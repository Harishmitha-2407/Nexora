from django.conf import settings
from django.db import models
from apps.common.models import TimeStampedModel


class ProfilePrivacySetting(TimeStampedModel):
    class VisibilityChoices(models.TextChoices):
        PUBLIC = "PUBLIC", "Public"
        CONNECTIONS = "CONNECTIONS", "Connections Only"
        PRIVATE = "PRIVATE", "Private"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="privacy_settings"
    )
    profile_visibility = models.CharField(
        max_length=20, choices=VisibilityChoices.choices, default=VisibilityChoices.PUBLIC
    )
    show_email = models.BooleanField(default=False)
    show_activity_status = models.BooleanField(default=True)
    allow_recruiter_discovery = models.BooleanField(default=True)
    track_profile_views = models.BooleanField(default=True)


class ProfileView(TimeStampedModel):
    profile_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile_views_received"
    )
    viewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile_views_made"
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["profile_owner", "-created_at"])]
