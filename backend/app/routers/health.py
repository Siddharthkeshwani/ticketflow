from fastapi import APIRouter, Request
from pydantic import BaseModel

router = APIRouter()


class Health(BaseModel):
    status: str


class ConfigIssue(BaseModel):
    name: str
    reason: str


class ConfigHealth(BaseModel):
    SUPABASE_URL: bool
    SUPABASE_ANON_KEY: bool
    SUPABASE_SERVICE_ROLE_KEY: bool
    GROQ_API_KEY: bool
    supabase_host: str | None
    groq_configured: bool
    config_errors: list[ConfigIssue]


@router.get("/health", response_model=Health)
def health():
    return {"status": "ok"}


@router.get("/health/config", response_model=ConfigHealth)
def health_config(request: Request):
    settings = request.app.state.settings
    errors = settings.errors()
    invalid = {item.name for item in errors}
    return {
        "SUPABASE_URL": "SUPABASE_URL" not in invalid,
        "SUPABASE_ANON_KEY": "SUPABASE_ANON_KEY" not in invalid,
        "SUPABASE_SERVICE_ROLE_KEY": "SUPABASE_SERVICE_ROLE_KEY" not in invalid,
        "GROQ_API_KEY": settings.groq_configured,
        "supabase_host": settings.supabase_host,
        "groq_configured": settings.groq_configured,
        "config_errors": [{"name": item.name, "reason": item.reason} for item in errors],
    }
