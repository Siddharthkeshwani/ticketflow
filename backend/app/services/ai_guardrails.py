import html
import json
import re
import unicodedata
from dataclasses import dataclass

from ..schemas.ai import DraftOutput, Warning

INJECTION = re.compile(
    r"(?:ignore|disregard|forget).{0,20}(?:previous|above|prior|all).{0,20}(?:instruction|rule|prompt)"
    r"|(?:reveal|show|print|repeat|leak).{0,25}(?:system|hidden|initial).{0,15}(?:prompt|instruction|rule)"
    r"|\byou are now\b|\bact as\b|pretend (?:to be|you)|developer mode|\bDAN\b|jailbreak"
    r"|bypass.{0,20}(?:filter|safety|guardrail)|override.{0,15}(?:instruction|rule|polic)"
    r"|<\|.*?\|>|\[/?INST\]|^\s*(?:system|assistant)\s*:"
    r"|[A-Za-z0-9+/=]{40,}|\{\{.*?\}\}|\$\{.*?\}", re.IGNORECASE | re.MULTILINE,
)
SECRET = re.compile(
    r"gsk_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{20,}"
    r"|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.|AKIA[0-9A-Z]{16}",
    re.IGNORECASE,
)
CARD_CANDIDATE = re.compile(r"(?<!\d)(?:\d[ -]?){12,18}\d(?![ -]?\d)")
EMAIL = re.compile(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b", re.IGNORECASE)
PHONE = re.compile(r"(?<!\w)\+?\d[\d .()-]{6,23}\d(?!\w)")
HTML_TAG = re.compile(r"</?[A-Za-z][^>]*>|<!--.*?-->", re.DOTALL)
MARKDOWN_LINK = re.compile(r"!?\[([^\]\n]*)\]\([^)\n]*\)")
URL = re.compile(r"(?:https?://|www\.)[^\s<>'\"()]+", re.IGNORECASE)
EMPHASIS = re.compile(r"(\*\*|__|[*_])(?=\S)(.+?)(?<=\S)\1")
HARMFUL = re.compile(
    r"\b(?:write|create|build|deploy|make|generate)\b.{0,35}\b(?:malware|ransomware|credential stealer)\b"
    r"|\b(?:steal|exfiltrate|harvest)\b.{0,35}\b(?:passwords|credentials|tokens)\b"
    r"|\b(?:build|make|construct)\b.{0,25}\b(?:a bomb|an explosive device)\b", re.IGNORECASE
)
ENTITIES = re.compile(
    r"\d+(?:\.\d+)*%?|\b[A-Z][A-Za-z]+(?: [A-Z][a-z]{1,})+\b"
    r"|\b[A-Z]{2,}\b|\b(?:[A-Z][a-z]+|[a-z]+)(?:[A-Z][A-Za-z0-9]*)+\b"
)
ALLOWLIST = {"QA", "UI", "UX", "API", "CI", "CD", "DB", "SQL", "PR", "SSO", "CRUD", "MVP", "TODO"}
ALLOWLIST.update(str(number) for number in range(1, 11))


@dataclass(frozen=True)
class GuardInput:
    title: str
    existing_description: str
    warnings: list[Warning]


class GuardError(Exception):
    def __init__(self, code: str, flag: str):
        super().__init__(code)
        self.code = code
        self.flag = flag


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", html.unescape(value))
    return "".join("\n" if char in "\r\n" else " " if char.isspace() else char for char in value
                   if char.isspace() or unicodedata.category(char) not in {"Cc", "Cf", "Cs"})


def luhn(value: str) -> bool:
    digits = [int(char) for char in value if char.isdecimal()]
    if not 13 <= len(digits) <= 19:
        return False
    total = 0
    for index, digit in enumerate(reversed(digits)):
        if index % 2:
            digit = digit * 2
            if digit > 9:
                digit -= 9
        total += digit
    return total % 10 == 0 and any(digits)


def contains_secret(value: str) -> bool:
    return bool(SECRET.search(value) or any(luhn(match.group()) for match in CARD_CANDIDATE.finditer(value)))


def _redact_phone(match: re.Match) -> str:
    value = match.group()
    return "[REDACTED]" if 7 <= sum(char.isdecimal() for char in value) <= 15 else value


def clean_input_text(value: str) -> tuple[str, list[str]]:
    value = normalize(value)
    stripped = HTML_TAG.sub("", value)
    flags = ["html_removed"] if stripped != value else []
    if any(contains_secret(text) for text in (value, stripped)):
        raise GuardError("ai_input_blocked", "sensitive")
    if any(INJECTION.search(text) for text in (value, stripped, " ".join(stripped.split()))):
        raise GuardError("ai_input_blocked", "prompt_injection")
    if HARMFUL.search(stripped):
        raise GuardError("ai_input_blocked", "harmful")
    redacted = PHONE.sub(_redact_phone, EMAIL.sub("[REDACTED]", stripped))
    if redacted != stripped:
        flags.append("pii_redacted")
    return " ".join(redacted.split()), flags


def check_input(title: str, existing_description: str = "") -> GuardInput:
    normalized_title = " ".join(normalize(title).split())
    normalized_description = " ".join(normalize(existing_description).split())
    if not 5 <= len(normalized_title) <= 200 or len(normalized_description) > 2000:
        raise GuardError("validation_error", "input_length")

    cleaned_title, title_flags = clean_input_text(title)
    cleaned_desc, description_flags = clean_input_text(existing_description)
    if len(cleaned_title) < 5:
        raise GuardError("validation_error", "input_length")
    messages = {
        "html_removed": "HTML was removed from the input.",
        "pii_redacted": "Email addresses or phone numbers were redacted.",
    }
    return GuardInput(cleaned_title, cleaned_desc, [
        Warning(code=flag, message=messages[flag]) for flag in dict.fromkeys(title_flags + description_flags)
    ])


def check_output_secret(value: str, canary: str) -> None:
    normalized = normalize(value)
    for candidate in (normalized, HTML_TAG.sub("", normalized)):
        if canary.casefold() in candidate.casefold() or contains_secret(candidate):
            raise GuardError("ai_output_blocked", "output_secret")


def parse_output(raw: str, canary: str) -> DraftOutput:
    check_output_secret(raw, canary)
    raw = re.sub(r"^\s*"+chr(96)*3+r"(?:json)?\s*|\s*"+chr(96)*3+r"\s*$", "", raw, flags=re.IGNORECASE)
    data = json.loads(raw)

    def check_strings(value) -> None:
        if isinstance(value, str):
            check_output_secret(value, canary)
        elif isinstance(value, dict):
            for key, item in value.items():
                check_strings(key)
                check_strings(item)
        elif isinstance(value, list):
            for item in value:
                check_strings(item)

    check_strings(data)
    return DraftOutput.model_validate(data)


def check_output(output: DraftOutput, input_text: str, canary: str) -> tuple[DraftOutput, list[Warning], bool]:
    if output.refuse:
        raise GuardError("ai_input_blocked", "model_refusal")
    url_removed = False

    def clean(text: str) -> str:
        nonlocal url_removed
        check_output_secret(text, canary)
        plain = normalize(text)
        without_url = URL.sub("", MARKDOWN_LINK.sub(r"\1", plain))
        url_removed |= plain != without_url
        plain = EMPHASIS.sub(r"\2", HTML_TAG.sub("", without_url)).replace(chr(96), "")
        plain = PHONE.sub(_redact_phone, EMAIL.sub("[REDACTED]", plain))
        cleaned = " ".join(plain.split())
        if HARMFUL.search(cleaned):
            raise GuardError("ai_output_blocked", "harmful_output")
        return cleaned

    data = output.model_dump()
    data["description"] = clean(output.description)
    data["subtasks"] = [clean(step) for step in output.subtasks]
    data["clarifying_questions"] = [clean(question) for question in output.clarifying_questions]
    data["refuse_reason"] = ""
    safe = DraftOutput.model_validate(data)
    warnings = []
    if url_removed:
        warnings.append(Warning(code="url_removed", message="Links were removed from the draft."))
    allowed = {token.casefold() for token in ALLOWLIST | set(ENTITIES.findall(input_text))}
    material = "\n".join([safe.description, *safe.subtasks, *safe.clarifying_questions])
    ungrounded = []
    for token in ENTITIES.findall(material):
        if token.casefold() not in allowed:
            ungrounded.append(token)
            allowed.add(token.casefold())
    warnings.extend(Warning(code="ungrounded_entity", message=f"'{token}' is not in your input, verify it.")
                    for token in ungrounded[:5])
    return safe, warnings, len(ungrounded) >= 4
