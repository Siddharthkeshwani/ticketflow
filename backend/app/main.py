import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import ConfigError, get_settings
from .errors import envelope, register_handlers
from .middleware import BodyLimitMiddleware, RequestIdMiddleware, SecurityHeadersMiddleware, StripApiPrefixMiddleware
from .routers import health

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)


def create_app() -> FastAPI:
    settings = get_settings()
    development = settings.ENV == "development"
    degraded = False
    try:
        settings.validate_required()
    except ConfigError as exc:
        logging.getLogger("ticketflow").error("%s", exc)
        if development:
            raise SystemExit(1) from None
        degraded = True

    application = FastAPI(title="TicketFlow", docs_url=None if degraded else "/docs",
                          openapi_url=None if degraded else "/openapi.json", redoc_url=None,
                          redirect_slashes=False)
    application.state.settings = settings
    register_handlers(application)
    application.include_router(health.router)
    if degraded:
        @application.middleware("http")
        async def config_guard(request, call_next):
            if request.scope["path"] not in {"/health", "/health/config"}:
                return envelope(503, "config_invalid", "The service configuration is incomplete.")
            return await call_next(request)
    else:
        from .routers import ai, me, projects, subtasks, tasks, users
        for router in (me, users, projects, tasks, subtasks, ai):
            application.include_router(router.router)
    if development:
        application.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                                   allow_methods=["GET", "POST", "PATCH", "DELETE"],
                                   allow_headers=["Authorization", "Content-Type", "X-Request-ID"])
    application.add_middleware(BodyLimitMiddleware)
    application.add_middleware(SecurityHeadersMiddleware, production=not development)
    application.add_middleware(RequestIdMiddleware)
    application.add_middleware(StripApiPrefixMiddleware)
    return application


app = create_app()
