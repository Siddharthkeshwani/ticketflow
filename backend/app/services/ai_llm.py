import json
import time
from dataclasses import dataclass

import httpx
from pydantic import ValidationError

from ..config import AI_DEADLINE, AI_TIMEOUT, LLM_FALLBACK_MODEL, LLM_PRIMARY_MODEL
from ..schemas.ai import DraftOutput, Warning
from .ai_guardrails import GuardError, check_output, parse_output
from .ai_prompts import CANARY

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MAX_RESPONSE_BYTES = 64 * 1024


@dataclass(frozen=True)
class ModelAttempt:
    model: str
    fallback: bool
    prompt_tokens: int | None
    completion_tokens: int | None


class ModelBlocked(Exception):
    def __init__(self, reason: GuardError, attempt: ModelAttempt):
        self.reason = reason
        self.attempt = attempt


def call_models(key: str, messages: list[dict[str, str]], grounded_text: str):
    deadline = time.monotonic() + AI_DEADLINE
    with httpx.Client(headers={"Authorization": f"Bearer {key}"}, follow_redirects=False) as client:
        for index, model in enumerate((LLM_PRIMARY_MODEL, LLM_FALLBACK_MODEL)):
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            attempt_limit = min(remaining, AI_TIMEOUT)
            attempt_deadline = time.monotonic() + attempt_limit
            try:
                with client.stream("POST", GROQ_URL, json={
                    "model": model, "messages": messages, "temperature": 0.2,
                    "max_completion_tokens": 700, "reasoning_effort": "low",
                    "response_format": {"type": "json_object"},
                }, timeout=attempt_limit) as upstream:
                    upstream.raise_for_status()
                    payload = bytearray()
                    for chunk in upstream.iter_bytes():
                        payload.extend(chunk)
                        if len(payload) > MAX_RESPONSE_BYTES or time.monotonic() > attempt_deadline:
                            raise ValueError("Model reply exceeded its budget.")
                data = json.loads(payload)
                usage = data.get("usage") or {}
                attempt = ModelAttempt(model, bool(index), usage.get("prompt_tokens"),
                                       usage.get("completion_tokens"))
                raw = data["choices"][0]["message"]["content"]
                if not isinstance(raw, str):
                    raise ValueError("Missing draft text.")
                try:
                    parsed = parse_output(raw, CANARY)
                    draft, warnings, strict = check_output(parsed, grounded_text, CANARY)
                except GuardError as exc:
                    raise ModelBlocked(exc, attempt) from None
                return draft, warnings, strict, attempt
            except httpx.HTTPStatusError as exc:
                if exc.response.status_code not in {404, 429} and exc.response.status_code < 500:
                    break
            except (httpx.RequestError, ValueError, ValidationError, KeyError, IndexError, TypeError, AttributeError):
                continue
    return None
