"""Simple sliding-window rate limiter (per process). Enough for MVP / single Cloud Run instance."""

from __future__ import annotations

import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.config import get_settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, *, limit_per_minute: int | None = None):
        super().__init__(app)
        self.limit = limit_per_minute
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next) -> Response:
        settings = get_settings()
        limit = self.limit if self.limit is not None else settings.rate_limit_per_minute
        if limit <= 0 or settings.app_env == "test":
            return await call_next(request)

        # Skip health checks
        if request.url.path.endswith("/health"):
            return await call_next(request)

        client = request.client.host if request.client else "unknown"
        auth = request.headers.get("authorization", "")
        key = f"{client}:{auth[:48]}"
        now = time.monotonic()
        window = self._hits[key]
        while window and now - window[0] > 60:
            window.popleft()
        if len(window) >= limit:
            return JSONResponse(
                status_code=429,
                content={"detail": "Muitas requisições. Tente novamente em instantes."},
            )
        window.append(now)
        return await call_next(request)
