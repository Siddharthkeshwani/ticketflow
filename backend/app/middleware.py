import re
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders

from .errors import envelope

MAX_JSON_BYTES = 64 * 1024
REQUEST_ID = re.compile(r"[a-zA-Z0-9._-]{1,64}\Z")


def is_api_path(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


class StripApiPrefixMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and is_api_path(scope["path"]):
            scope = dict(scope)
            scope["path"] = scope["path"][4:] or "/"
            if scope.get("raw_path", b"").startswith(b"/api"):
                scope["raw_path"] = scope["raw_path"][4:] or b"/"
            if not scope.get("root_path"):
                scope["root_path"] = "/api"
        await self.app(scope, receive, send)


class RequestIdMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            supplied = Headers(scope=scope).get("x-request-id", "")
            scope.setdefault("state", {})["request_id"] = (
                supplied if REQUEST_ID.fullmatch(supplied) else str(uuid4())
            )
        await self.app(scope, receive, send)


class SecurityHeadersMiddleware:
    def __init__(self, app, production: bool):
        self.app = app
        self.production = production

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        values = {
            "X-Request-ID": scope["state"]["request_id"],
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
            "Cache-Control": "no-store",
        }
        if self.production:
            values["Strict-Transport-Security"] = "max-age=31536000"
        scope["state"]["response_headers"] = values

        async def secure_send(message):
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message).update(values)
            await send(message)

        await self.app(scope, receive, secure_send)


class BodyLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH", "DELETE"}:
            await self.app(scope, receive, send)
            return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > MAX_JSON_BYTES:
                await envelope(413, "payload_too_large", "Request exceeds 64 KB.")(scope, receive, send)
                return
            if not message.get("more_body"):
                break

        replayed = False

        async def replay():
            nonlocal replayed
            if replayed:
                return await receive()
            replayed = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay, send)
