import logging
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("app")


class AppError(Exception):
    """Domain error rendered as {"error": {"code", "message"}}. Messages must be safe to show users."""

    def __init__(self, status: int, code: str, message: str, headers: dict[str, str] | None = None):
        self.status, self.code, self.message, self.headers = status, code, message, headers


def not_found(what: str = "Resource") -> AppError:
    # Also used for resources owned by someone else, so existence isn't leaked.
    return AppError(404, "not_found", f"{what} not found")


def _body(code: str, message: str, details: object = None) -> dict:
    err: dict = {"code": code, "message": message}
    if details is not None:
        err["details"] = details
    return {"error": err}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app(_: Request, e: AppError):
        return JSONResponse(_body(e.code, e.message), status_code=e.status, headers=e.headers)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, e: RequestValidationError):
        details = [{"loc": [str(p) for p in err["loc"]], "msg": err["msg"]} for err in e.errors()]
        return JSONResponse(_body("validation_error", "Some fields are invalid.", details), status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, e: StarletteHTTPException):
        code = {401: "unauthorized", 404: "not_found", 405: "method_not_allowed"}.get(
            e.status_code, "http_error"
        )
        return JSONResponse(
            _body(code, str(e.detail)), status_code=e.status_code, headers=getattr(e, "headers", None)
        )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, e: Exception):
        ref = uuid.uuid4().hex[:12]
        log.exception("unhandled error ref=%s", ref)
        return JSONResponse(_body("internal_error", f"Something went wrong (ref {ref})."), status_code=500)
