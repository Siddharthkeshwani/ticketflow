import re
import time
from datetime import datetime, timezone
from uuid import UUID

from ..config import get_settings
from ..db import find_row, service_client
from ..errors import error, forbidden, missing, validation
from ..schemas.ai import DraftResponse, ReviewDecision, Warning
from .ai_guardrails import GuardError, check_input, clean_input_text
from .ai_llm import ModelBlocked, call_models, ModelAttempt
from .ai_prompts import build_messages
from .ai_rate_limit import reserve

VAGUE = re.compile(r"^(?:fix it|stuff|improve|help|make it better|do it)[.!? ]*$", re.IGNORECASE)
BLOCK_MESSAGE = "This request can't be processed. Rephrase the task."
UNAVAILABLE = "AI is temporarily unavailable. You can still fill the task manually."


def generate_draft(title: str, existing_description: str = "", *, project_id: UUID | None = None,
                   user_id: UUID | None = None, persist: bool = True) -> DraftResponse:
    started = time.monotonic()
    draft_id = None
    project = {}
    if persist:
        if project_id is None or user_id is None:
            raise ValueError("A user and project are required for a stored draft.")
        project = find_row("projects", project_id, "name,description")
        draft_id = reserve(user_id, project_id)

    def save(status: str, safe_title: str, flags: list[str], attempt: ModelAttempt | None = None,
             output: dict | None = None) -> None:
        if draft_id is None:
            return
        service_client().table("ai_drafts").update({
            "status": status, "input_title": safe_title, "output": output,
            "flags": list(dict.fromkeys(flags)), "latency_ms": round((time.monotonic() - started) * 1000),
            "model_used": attempt.model if attempt else None,
            "fallback_used": attempt.fallback if attempt else False,
            "prompt_tokens": attempt.prompt_tokens if attempt else None,
            "completion_tokens": attempt.completion_tokens if attempt else None,
        }).eq("id", str(draft_id)).execute()

    try:
        checked = check_input(title, existing_description)
    except GuardError as exc:
        save("blocked", "[Blocked input]", [exc.flag])
        if exc.code == "validation_error":
            raise validation("Use a title of 5 to 200 characters and a description of up to 2000.") from None
        raise error(422, exc.code, BLOCK_MESSAGE) from None

    warnings = list(checked.warnings)
    context = ""
    if project:
        try:
            context, flags = clean_input_text(f"{project['name']} {project['description']}")
            warnings.extend(Warning(code=flag, message="Project context was sanitised.") for flag in flags
                            if flag not in {warning.code for warning in checked.warnings})
        except GuardError:
            warnings.append(Warning(code="project_context_omitted", message="Unsafe project context was excluded."))

    if not checked.existing_description and VAGUE.fullmatch(checked.title):
        response = DraftResponse(draft_id=draft_id, model_used=None, fallback_used=False,
                                 description="", subtasks=[], suggested_priority="medium",
                                 needs_clarification=True, warnings=warnings, strict_review=False,
                                 clarifying_questions=["What needs to change?",
                                                       "How will you know the task is complete?"])
        save("pending_review", checked.title, [item.code for item in warnings],
             output=response.model_dump(mode="json", exclude={"draft_id"}))
        return response

    settings = get_settings()
    try:
        result = call_models(settings.GROQ_API_KEY, build_messages(checked.title, checked.existing_description, context),
                             "\n".join((checked.title, checked.existing_description, context))) if settings.groq_configured else None
    except ModelBlocked as exc:
        save("blocked", checked.title, [*(item.code for item in warnings), exc.reason.flag], exc.attempt)
        if exc.reason.code == "ai_input_blocked":
            raise error(422, "ai_input_blocked", BLOCK_MESSAGE) from None
        raise error(502, "ai_output_blocked", "The draft could not be shown. You can fill the task manually.") from None

    if result is None:
        save("failed", checked.title, [*(item.code for item in warnings), "model_unavailable"])
        raise error(503, "ai_unavailable", UNAVAILABLE)

    draft, output_warnings, strict, attempt = result
    warnings.extend(output_warnings)
    response = DraftResponse(
        draft_id=draft_id, model_used=attempt.model, fallback_used=attempt.fallback,
        warnings=warnings, strict_review=strict, **draft.model_dump(exclude={"refuse", "refuse_reason"})
    )
    save("pending_review", checked.title, [item.code for item in warnings], attempt,
         response.model_dump(mode="json", exclude={"draft_id"}))
    return response


def review_draft(draft_id: UUID, user_id: UUID, decision: ReviewDecision):
    draft = find_row("ai_drafts", draft_id, "requested_by,status,output")
    if draft["requested_by"] != str(user_id):
        raise forbidden()
    if draft["status"] == decision:
        return {"status": decision}
    if draft["status"] != "pending_review" or draft["output"] is None:
        raise validation("This draft has already been reviewed or is unavailable.")
    if decision != "rejected" and draft["output"]["needs_clarification"]:
        raise validation("Clarify the title and generate another draft.")
    result = service_client().table("ai_drafts").update(
        {"status": decision, "reviewed_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", str(draft_id)).eq("requested_by", str(user_id)).eq("status", "pending_review").execute()
    if not result.data:
        latest = find_row("ai_drafts", draft_id, "status")
        if latest["status"] != decision:
            raise validation("This draft has already been reviewed.")
    return {"status": decision}
