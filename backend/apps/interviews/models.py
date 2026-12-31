from django.conf import settings
from django.db import models
from django.db.models import Q
from apps.applications.models import Application
from apps.common.models import SoftDeleteModel, TimeStampedModel


class Interview(SoftDeleteModel):
    class TypeChoices(models.TextChoices):
        HR = "HR", "HR Interview"
        TECHNICAL = "TECHNICAL", "Technical Interview"
        CODING = "CODING", "Coding Interview"
        MANAGERIAL = "MANAGERIAL", "Managerial Interview"
        FINAL = "FINAL", "Final Interview"

    class ModeChoices(models.TextChoices):
        VIDEO = "VIDEO", "Video Call"
        ONSITE = "ONSITE", "On-site"
        PHONE = "PHONE", "Phone"

    class StatusChoices(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        CONFIRMED = "CONFIRMED", "Confirmed"
        RESCHEDULED = "RESCHEDULED", "Rescheduled"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"
        NO_SHOW = "NO_SHOW", "No Show"

    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="interviews"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_interviews",
    )
    interview_type = models.CharField(
        max_length=24, choices=TypeChoices.choices, default=TypeChoices.TECHNICAL
    )
    mode = models.CharField(max_length=16, choices=ModeChoices.choices, default=ModeChoices.VIDEO)
    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.SCHEDULED, db_index=True
    )
    scheduled_start = models.DateTimeField(db_index=True)
    scheduled_end = models.DateTimeField(db_index=True)
    timezone_name = models.CharField(max_length=64, default="UTC")
    meeting_link = models.URLField(blank=True, default="")
    location = models.CharField(max_length=255, blank=True, default="")
    instructions = models.TextField(blank=True, default="")
    cancellation_reason = models.TextField(blank=True, default="")
    reminder_sent = models.BooleanField(default=False)

    class Meta:
        ordering = ["scheduled_start"]
        constraints = [
            models.CheckConstraint(
                condition=Q(scheduled_start__lt=models.F("scheduled_end")),
                name="chk_interview_time_order",
            )
        ]

    def __str__(self):
        return f"{self.interview_type} for {self.application.candidate.full_name}"


class InterviewerAssignment(TimeStampedModel):
    interview = models.ForeignKey(
        Interview, on_delete=models.CASCADE, related_name="assignments"
    )
    interviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="interview_assignments"
    )
    is_lead = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["interview", "interviewer"], name="uniq_interviewer_per_interview"
            )
        ]


class InterviewFeedback(TimeStampedModel):
    class RecommendationChoices(models.TextChoices):
        STRONG_HIRE = "STRONG_HIRE", "Strong Hire"
        HIRE = "HIRE", "Hire"
        HOLD = "HOLD", "Hold"
        NO_HIRE = "NO_HIRE", "No Hire"

    interview = models.ForeignKey(
        Interview, on_delete=models.CASCADE, related_name="feedback_entries"
    )
    interviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="submitted_feedback"
    )
    technical_rating = models.PositiveSmallIntegerField()
    problem_solving_rating = models.PositiveSmallIntegerField()
    communication_rating = models.PositiveSmallIntegerField()
    experience_rating = models.PositiveSmallIntegerField()
    role_competency_rating = models.PositiveSmallIntegerField()
    overall_rating = models.DecimalField(max_digits=3, decimal_places=2)
    strengths = models.TextField(blank=True, default="")
    areas_for_improvement = models.TextField(blank=True, default="")
    comments = models.TextField(blank=True, default="")
    recommendation = models.CharField(
        max_length=20, choices=RecommendationChoices.choices, db_index=True
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["interview", "interviewer"], name="uniq_feedback_per_interviewer"
            ),
            models.CheckConstraint(
                condition=Q(technical_rating__gte=1, technical_rating__lte=5)
                & Q(problem_solving_rating__gte=1, problem_solving_rating__lte=5)
                & Q(communication_rating__gte=1, communication_rating__lte=5)
                & Q(experience_rating__gte=1, experience_rating__lte=5)
                & Q(role_competency_rating__gte=1, role_competency_rating__lte=5),
                name="chk_interview_ratings_1_to_5",
            ),
        ]
