import contextvars
import logging
import time
import uuid

logger = logging.getLogger("apps.request")

_correlation_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("correlation_id", default="")
_client_ip_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("client_ip", default="")


def get_current_correlation_id() -> str:
    return _correlation_id_ctx.get("")


def get_current_client_ip() -> str:
    return _client_ip_ctx.get("")


def _extract_client_ip(request) -> str:
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "")


class CorrelationIdMiddleware:
    """Attach a correlation ID and client IP to contextvars and response headers."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        corr_id = request.headers.get("X-Correlation-ID") or str(uuid.uuid4())
        ip = _extract_client_ip(request)
        token_corr = _correlation_id_ctx.set(corr_id)
        token_ip = _client_ip_ctx.set(ip)
        request.correlation_id = corr_id
        try:
            response = self.get_response(request)
            response["X-Correlation-ID"] = corr_id
            return response
        finally:
            _correlation_id_ctx.reset(token_corr)
            _client_ip_ctx.reset(token_ip)


class RequestLoggingMiddleware:
    """Emit structured logs for API requests without logging sensitive payloads."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.monotonic()
        response = self.get_response(request)
        duration_ms = int((time.monotonic() - start) * 1000)
        corr_id = getattr(request, "correlation_id", "-")
        user_id = getattr(getattr(request, "user", None), "id", "anon")
        logger.info(
            "method=%s path=%s status=%s duration_ms=%d user=%s correlation_id=%s",
            request.method,
            request.path,
            response.status_code,
            duration_ms,
            user_id,
            corr_id,
        )
        return response
