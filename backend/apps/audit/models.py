from django.conf import settings
from django.db import models
from apps.common.models import UUIDModel


class AuditLog(UUIDModel):
    """Immutable audit trail for security, compliance, and hiring transparency."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    user_email = models.EmailField(blank=True, default="")
    company_id = models.UUIDField(null=True, blank=True, db_index=True)
    action = models.CharField(max_length=100, db_index=True)
    module = models.CharField(max_length=64, db_index=True)
    record_id = models.CharField(max_length=128, blank=True, default="", db_index=True)
    previous_values = models.JSONField(null=True, blank=True)
    new_values = models.JSONField(null=True, blank=True)
    correlation_id = models.CharField(max_length=128, blank=True, default="", db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["company_id", "module", "created_at"]),
            models.Index(fields=["company_id", "action", "created_at"]),
        ]

    def __str__(self):
        return f"[{self.module}] {self.action} ({self.record_id})"
