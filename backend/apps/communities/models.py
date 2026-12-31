import uuid
from django.conf import settings
from django.db import models
from django.utils.text import slugify
from apps.common.models import SoftDeleteModel, TimeStampedModel
from apps.companies.models import Company


class Group(SoftDeleteModel):
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=200, unique=True)
    description = models.TextField(blank=True, default="")
    category = models.CharField(max_length=80, default="Technology")
    is_private = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_groups"
    )

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = f"{slugify(self.name)[:150]}-{str(uuid.uuid4())[:6]}"
        super().save(*args, **kwargs)


class GroupMember(TimeStampedModel):
    class RoleChoices(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        MODERATOR = "MODERATOR", "Moderator"
        MEMBER = "MEMBER", "Member"

    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="group_memberships"
    )
    role = models.CharField(max_length=16, choices=RoleChoices.choices, default=RoleChoices.MEMBER)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["group", "user"], name="uniq_group_member")
        ]


class GroupPost(SoftDeleteModel):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="posts")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="group_posts"
    )
    title = models.CharField(max_length=200)
    content = models.TextField()

    class Meta:
        ordering = ["-created_at"]


class CareerEvent(SoftDeleteModel):
    class EventTypeChoices(models.TextChoices):
        WEBINAR = "WEBINAR", "Webinar"
        WORKSHOP = "WORKSHOP", "Workshop"
        NETWORKING = "NETWORKING", "Networking Session"
        CAREER_FAIR = "CAREER_FAIR", "Career Fair"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    event_type = models.CharField(
        max_length=24, choices=EventTypeChoices.choices, default=EventTypeChoices.WEBINAR
    )
    host = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="hosted_events"
    )
    company = models.ForeignKey(
        Company, on_delete=models.SET_NULL, null=True, blank=True, related_name="events"
    )
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField()
    meeting_link = models.URLField(blank=True, default="")
    location = models.CharField(max_length=200, blank=True, default="Online")
    max_attendees = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["starts_at"]


class EventRegistration(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        REGISTERED = "REGISTERED", "Registered"
        ATTENDED = "ATTENDED", "Attended"
        CANCELLED = "CANCELLED", "Cancelled"

    event = models.ForeignKey(CareerEvent, on_delete=models.CASCADE, related_name="registrations")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="event_registrations"
    )
    status = models.CharField(
        max_length=16, choices=StatusChoices.choices, default=StatusChoices.REGISTERED
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["event", "user"], name="uniq_event_registration")
        ]
