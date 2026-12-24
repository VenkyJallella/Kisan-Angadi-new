from fastapi import Request
from fastapi.responses import JSONResponse


class ApiError(Exception):
    """An expected failure. The frontend maps `code` to a translated message."""

    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


async def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse({"error": {"code": exc.code, "message": exc.message}}, status_code=exc.status)


def not_found(what: str) -> ApiError:
    return ApiError(404, "not_found", f"{what} not found")
