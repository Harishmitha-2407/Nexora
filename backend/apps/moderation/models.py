from django.conf import settings
from django.db import models
from apps.common.models import TimeStampedModel


class Report(TimeStampedModel):
    class TargetTypeChoices(models.TextChoices):
        USER = "USER", "User"
        POST = "POST", "Post"
        COMMENT = "COMMENT", "Comment"
        JOB = "JOB", "Job"
        COMPANY_REVIEW = "COMPANY_REVIEW", "Company Review"
        MESSAGE = "MESSAGE", "Message"

    class StatusChoices(models.TextChoices):
        OPEN = "OPEN", "Open"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        RESOLVED = "RESOLVED", "Resolved"
        DISMISSED = "DISMISSED", "Dismissed"

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="filed_reports"
    )
    target_type = models.CharField(max_length=24, choices=TargetTypeChoices.choices)
    target_id = models.CharField(max_length=128)
    reason = models.CharField(max_length=200)
    details = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.OPEN, db_index=True
    )

    class Meta:
        ordering = ["-created_at"]


class ModerationAction(TimeStampedModel):
    class ActionTypeChoices(models.TextChoices):
        REMOVE_CONTENT = "REMOVE_CONTENT", "Remove Content"
        SUSPEND_USER = "SUSPEND_USER", "Suspend User"
        CLOSE_JOB = "CLOSE_JOB", "Close Job"
        DISMISS = "DISMISS", "Dismiss Report"

    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name="actions")
    moderator = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="moderation_actions"
    )
    action_type = models.CharField(max_length=24, choices=ActionTypeChoices.choices)
    notes = models.TextField(blank=True, default="")
