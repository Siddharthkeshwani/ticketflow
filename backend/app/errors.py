import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import JSONResponse

logger = logging.getLogger("ticketflow")


def error(status: int, code: str, message: str, headers: dict | None = None) -> HTTPException:
    return HTTPException(status, {"code": code, "message": message}, headers=headers)


def envelope(status: int, code: str, message: str, headers: dict | None = None) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status, headers)


def missing() -> HTTPException:
    return error(404, "not_found", "The requested item was not found.")


def forbidden() -> HTTPException:
    return error(403, "forbidden", "You do not have permission to do that.")


def validation(message: str) -> HTTPException:
    return error(422, "validation_error", message)


def register_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    def handle_http(request: Request, exc: StarletteHTTPException):
        if isinstance(exc.detail, dict):
            detail = exc.detail
        elif exc.status_code == 404:
            detail = missing().detail
        elif exc.status_code == 405:
            detail = {"code": "validation_error", "message": "Method not allowed."}
        else:
            detail = {"code": "internal_error", "message": "The request could not be completed."}
        if exc.status_code in (401, 403):
            logger.info("request_id=%s status=%s code=%s", request.state.request_id,
                        exc.status_code, detail["code"])
        return envelope(exc.status_code, detail["code"], detail["message"], exc.headers)

    @app.exception_handler(RequestValidationError)
    def handle_validation(_: Request, exc: RequestValidationError):
        fields = sorted({".".join(str(part) for part in issue["loc"][:2])
                         for issue in exc.errors()})
        return envelope(422, "validation_error", "Check these fields: " + ", ".join(fields))

    @app.exception_handler(Exception)
    def handle_unexpected(request: Request, exc: Exception):
        # Traceback location and type aid debugging without logging exception text or input.
        logger.error("request_id=%s exception=%s", request.state.request_id,
                     type(exc).__name__, exc_info=(type(exc), Exception("Details suppressed"), exc.__traceback__))
        return envelope(500, "internal_error", "An unexpected error occurred.",
                        request.state.response_headers)
