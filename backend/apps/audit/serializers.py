from rest_framework import serializers
from apps.audit.models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = [
            "id",
            "user",
            "user_email",
            "company_id",
            "action",
            "module",
            "record_id",
            "previous_values",
            "new_values",
            "correlation_id",
            "ip_address",
            "created_at",
        ]
        read_only_fields = fields
