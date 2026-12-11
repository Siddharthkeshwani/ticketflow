import logging
from typing import Annotated

from fastapi import Depends, Header, Request
from supabase_auth.errors import AuthApiError

from .db import anon_client, service_client
from .errors import error, forbidden
from .schemas.common import Profile, Role

logger = logging.getLogger("ticketflow")


def get_current_user(request: Request, authorization: Annotated[str | None, Header()] = None) -> Profile:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise error(401, "missing_token", "Sign in to continue.", {"WWW-Authenticate": "Bearer"})
    try:
        auth_user = anon_client().auth.get_user(token.strip())
    except AuthApiError as exc:
        expired = "expired" in str(exc).lower()
        logger.info("request_id=%s supabase_auth=%s", request.state.request_id,
                    "expired" if expired else "rejected")
        raise error(401, "expired_token" if expired else "invalid_token",
                    "Your session is invalid or expired. Sign in again.") from None
    except Exception as exc:
        logger.info("request_id=%s supabase_auth_error=%s", request.state.request_id, type(exc).__name__)
        raise error(401, "invalid_token", "Your session could not be verified.") from None
    if not auth_user or not auth_user.user:
        raise error(401, "invalid_token", "Your session could not be verified.")
    response = service_client().table("profiles").select("id,email,full_name,role").eq(
        "id", str(auth_user.user.id)
    ).limit(1).execute()
    if not response.data:
        logger.info("request_id=%s auth_profile_missing", request.state.request_id)
        raise forbidden()
    return Profile.model_validate(response.data[0])


User = Annotated[Profile, Depends(get_current_user)]


def require_role(role: Role):
    def require(user: User) -> Profile:
        if user.role != role:
            raise forbidden()
        return user
    return require


def can_modify_project(user: Profile, project: dict) -> bool:
    return user.role == "admin" or str(user.id) == project["owner_id"]


def can_delete_task(user: Profile, task: dict, project: dict) -> bool:
    return can_modify_project(user, project) or str(user.id) == task["reporter_id"]


def can_modify_task(user: Profile, task: dict, project: dict) -> bool:
    return can_delete_task(user, task, project) or str(user.id) == task["assignee_id"]
