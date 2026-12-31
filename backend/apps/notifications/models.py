from django.conf import settings
from django.db import models
from apps.common.models import TimeStampedModel
from apps.companies.models import Company


class EmailTemplate(TimeStampedModel):
    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, null=True, blank=True, related_name="email_templates"
    )
    template_key = models.CharField(max_length=64, db_index=True)
    subject = models.CharField(max_length=255)
    body_text = models.TextField()
    body_html = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["template_key"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "template_key"], name="uniq_email_template_per_company"
            )
        ]


class EmailDeliveryLog(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SENT = "SENT", "Sent"
        FAILED = "FAILED", "Failed"
        RETRYING = "RETRYING", "Retrying"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="email_logs",
    )
    company_id = models.UUIDField(null=True, blank=True, db_index=True)
    recipient_email = models.EmailField(db_index=True)
    template_key = models.CharField(max_length=64, db_index=True)
    subject = models.CharField(max_length=255)
    body_text = models.TextField()
    body_html = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=16, choices=StatusChoices.choices, default=StatusChoices.PENDING, db_index=True
    )
    attempts = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class Notification(TimeStampedModel):
    class CategoryChoices(models.TextChoices):
        APPLICATION = "APPLICATION", "Application"
        INTERVIEW = "INTERVIEW", "Interview"
        OFFER = "OFFER", "Offer"
        AI_MATCH = "AI_MATCH", "AI Match"
        SYSTEM = "SYSTEM", "System"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    category = models.CharField(
        max_length=24, choices=CategoryChoices.choices, default=CategoryChoices.SYSTEM, db_index=True
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    related_model = models.CharField(max_length=64, blank=True, default="")
    related_id = models.CharField(max_length=64, blank=True, default="")
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_read", "-created_at"]),
        ]


def default_channel_matrix():
    return {
        "NEW_MESSAGE": {"in_app": True, "email": False, "sms": False},
        "JOB_MATCH": {"in_app": True, "email": True, "sms": False},
        "INTERVIEW_REMINDER": {"in_app": True, "email": True, "sms": True},
        "CONNECTION_REQUEST": {"in_app": True, "email": False, "sms": False},
        "APPLICATION_UPDATE": {"in_app": True, "email": True, "sms": False},
        "OFFER_UPDATE": {"in_app": True, "email": True, "sms": True},
        "CAREER_AI": {"in_app": True, "email": False, "sms": False},
        "SECURITY_ALERT": {"in_app": True, "email": True, "sms": False},
    }


class NotificationPreference(TimeStampedModel):
    class DigestFrequencyChoices(models.TextChoices):
        INSTANT = "INSTANT", "Instant"
        DAILY = "DAILY", "Daily Digest"
        WEEKLY = "WEEKLY", "Weekly Digest"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preference"
    )
    email_application_updates = models.BooleanField(default=True)
    email_interview_updates = models.BooleanField(default=True)
    email_offer_updates = models.BooleanField(default=True)
    email_job_alerts = models.BooleanField(default=True)
    in_app_enabled = models.BooleanField(default=True)

    # Multi-channel preferences, SMS consent & quiet hours
    sms_enabled = models.BooleanField(default=False)
    sms_consent_granted = models.BooleanField(default=False)
    sms_country_code = models.CharField(max_length=8, default="+91")
    sms_phone_number = models.CharField(max_length=24, blank=True, default="")
    phone_verified = models.BooleanField(default=False)
    push_enabled = models.BooleanField(default=False)
    digest_frequency = models.CharField(
        max_length=16, choices=DigestFrequencyChoices.choices, default=DigestFrequencyChoices.INSTANT
    )
    quiet_hours_start = models.CharField(max_length=5, blank=True, default="")  # HH:MM
    quiet_hours_end = models.CharField(max_length=5, blank=True, default="")    # HH:MM
    timezone_name = models.CharField(max_length=64, default="UTC")
    do_not_disturb = models.BooleanField(default=False)
    notifications_paused = models.BooleanField(default=False)
    channel_matrix = models.JSONField(default=default_channel_matrix, blank=True)


class NotificationEvent(TimeStampedModel):
    """Transactional outbox record guaranteeing idempotent event-driven notifications."""

    event_key = models.CharField(max_length=48, db_index=True)
    category = models.CharField(max_length=24, db_index=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_events"
    )
    company_id = models.UUIDField(null=True, blank=True, db_index=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    payload = models.JSONField(default=dict, blank=True)
    idempotency_key = models.CharField(max_length=180, unique=True)
    is_critical_security = models.BooleanField(default=False)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class NotificationDelivery(TimeStampedModel):
    class ChannelChoices(models.TextChoices):
        IN_APP = "IN_APP", "In-App"
        EMAIL = "EMAIL", "Email"
        SMS = "SMS", "SMS"
        PUSH = "PUSH", "Push"

    class StatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SENT = "SENT", "Sent"
        DELIVERED = "DELIVERED", "Delivered"
        FAILED = "FAILED", "Failed"
        RETRYING = "RETRYING", "Retrying"
        SUPPRESSED = "SUPPRESSED", "Suppressed by Preference/Quiet Hours"

    event = models.ForeignKey(
        NotificationEvent, on_delete=models.CASCADE, related_name="deliveries"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_deliveries"
    )
    channel = models.CharField(max_length=16, choices=ChannelChoices.choices, db_index=True)
    provider = models.CharField(max_length=32, blank=True, default="")
    recipient = models.CharField(max_length=200, blank=True, default="")
    status = models.CharField(
        max_length=24, choices=StatusChoices.choices, default=StatusChoices.PENDING, db_index=True
    )
    external_id = models.CharField(max_length=128, blank=True, default="")
    attempts = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["event", "channel"], name="uniq_delivery_event_channel")
        ]


class NotificationRetry(TimeStampedModel):
    delivery = models.ForeignKey(
        NotificationDelivery, on_delete=models.CASCADE, related_name="retries"
    )
    attempt_number = models.PositiveIntegerField(default=1)
    error_message = models.TextField(blank=True, default="")
    next_retry_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
