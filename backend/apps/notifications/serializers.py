from rest_framework import serializers
from apps.notifications.models import (
    EmailDeliveryLog,
    EmailTemplate,
    Notification,
    NotificationDelivery,
    NotificationPreference,
)


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "category",
            "title",
            "message",
            "related_model",
            "related_id",
            "is_read",
            "read_at",
            "created_at",
        ]
        read_only_fields = fields


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            "email_application_updates",
            "email_interview_updates",
            "email_offer_updates",
            "email_job_alerts",
            "in_app_enabled",
            "sms_enabled",
            "sms_consent_granted",
            "sms_country_code",
            "sms_phone_number",
            "phone_verified",
            "push_enabled",
            "digest_frequency",
            "quiet_hours_start",
            "quiet_hours_end",
            "timezone_name",
            "do_not_disturb",
            "notifications_paused",
            "channel_matrix",
        ]
        read_only_fields = ["phone_verified"]


class NotificationDeliverySerializer(serializers.ModelSerializer):
    event_key = serializers.CharField(source="event.event_key", read_only=True)
    title = serializers.CharField(source="event.title", read_only=True)

    class Meta:
        model = NotificationDelivery
        fields = [
            "id",
            "event_key",
            "title",
            "channel",
            "provider",
            "recipient",
            "status",
            "external_id",
            "attempts",
            "error_message",
            "delivered_at",
            "created_at",
        ]
        read_only_fields = fields


class EmailTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmailTemplate
        fields = ["id", "company", "template_key", "subject", "body_text", "body_html", "is_active"]
        read_only_fields = ["id", "company"]


class EmailDeliveryLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmailDeliveryLog
        fields = [
            "id",
            "recipient_email",
            "template_key",
            "subject",
            "status",
            "attempts",
            "error_message",
            "sent_at",
            "created_at",
        ]
        read_only_fields = fields
