from typing import Any
from apps.audit.models import AuditLog
from apps.common.middleware import get_current_client_ip, get_current_correlation_id

SENSITIVE_KEYS = {
    "password",
    "new_password",
    "old_password",
    "password_hash",
    "token",
    "access",
    "refresh",
    "secret",
    "authorization",
    "api_key",
}


def scrub_sensitive_data(payload: Any) -> Any:
    """Recursively redact sensitive keys before writing to AuditLog."""
    if isinstance(payload, dict):
        cleaned = {}
        for k, v in payload.items():
            if any(s in str(k).lower() for s in SENSITIVE_KEYS):
                cleaned[k] = "[REDACTED]"
            else:
                cleaned[k] = scrub_sensitive_data(v)
        return cleaned
    if isinstance(payload, list):
        return [scrub_sensitive_data(item) for item in payload]
    if isinstance(payload, (str, int, float, bool)) or payload is None:
        return payload
    return str(payload)


def log_audit_event(
    *,
    action: str,
    module: str,
    record_id: Any = "",
    user=None,
    company_id: Any = None,
    previous_values: Any = None,
    new_values: Any = None,
    ip_address: str | None = None,
    correlation_id: str | None = None,
) -> AuditLog:
    corr_id = correlation_id or get_current_correlation_id() or ""
    ip = ip_address or get_current_client_ip() or None
    if ip == "":
        ip = None

    resolved_user = user if (user and getattr(user, "is_authenticated", False)) else None
    user_email = getattr(resolved_user, "email", "") if resolved_user else ""

    return AuditLog.objects.create(
        user=resolved_user,
        user_email=user_email,
        company_id=company_id,
        action=action,
        module=module,
        record_id=str(record_id or ""),
        previous_values=scrub_sensitive_data(previous_values) if previous_values is not None else None,
        new_values=scrub_sensitive_data(new_values) if new_values is not None else None,
        correlation_id=corr_id,
        ip_address=ip,
    )
