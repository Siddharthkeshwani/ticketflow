from datetime import datetime, timedelta, timezone
from uuid import UUID

from postgrest.exceptions import APIError

from ..config import AI_LIMIT_DAY, AI_LIMIT_MINUTE
from ..db import service_client
from ..errors import error, missing


def reserve(user_id: UUID, project_id: UUID) -> UUID:
    try:
        result = service_client().rpc("reserve_ai_draft", {
            "p_user": str(user_id), "p_project": str(project_id),
            "p_limit_minute": AI_LIMIT_MINUTE, "p_limit_day": AI_LIMIT_DAY,
        }).execute().data
    except APIError as exc:
        if exc.code == "23503":
            raise missing() from None
        raise
    if retry := result.get("retry_after"):
        raise error(429, "ai_rate_limited", f"AI limit reached. Try again in {retry} s.",
                    {"Retry-After": str(retry)})
    return UUID(result["id"])


def get_usage(user_id: UUID):
    now = datetime.now(timezone.utc)
    counts = {}
    for name, window in (("used_last_minute", timedelta(minutes=1)), ("used_today", timedelta(days=1))):
        response = service_client().table("ai_drafts").select("id", head=True, count="exact").eq(
            "requested_by", str(user_id)
        ).gt("created_at", (now - window).isoformat()).execute()
        counts[name] = response.count or 0
    return {**counts, "limit_minute": AI_LIMIT_MINUTE, "limit_day": AI_LIMIT_DAY}
