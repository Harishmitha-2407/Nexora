from django.conf import settings
from django.db import models
from apps.candidates.models import CandidateProfile
from apps.common.models import SoftDeleteModel, TimeStampedModel
from apps.jobs.models import ApplicationQuestion, Job
from apps.resumes.models import Resume


class Application(SoftDeleteModel):
    class StatusChoices(models.TextChoices):
        APPLIED = "APPLIED", "Applied"
        RESUME_REVIEW = "RESUME_REVIEW", "Resume Review"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        SCREENING = "SCREENING", "Screening"
        SHORTLISTED = "SHORTLISTED", "Shortlisted"
        ASSESSMENT = "ASSESSMENT", "Assessment"
        INTERVIEW = "INTERVIEW", "Interview"
        INTERVIEW_SCHEDULED = "INTERVIEW_SCHEDULED", "Interview Scheduled"
        INTERVIEW_COMPLETED = "INTERVIEW_COMPLETED", "Interview Completed"
        FINAL_REVIEW = "FINAL_REVIEW", "Final Review"
        SELECTED = "SELECTED", "Selected"
        OFFERED = "OFFERED", "Offered"
        OFFER_SENT = "OFFER_SENT", "Offer Sent"
        HIRED = "HIRED", "Hired"
        REJECTED = "REJECTED", "Rejected"
        WITHDRAWN = "WITHDRAWN", "Withdrawn"

    class SourceChoices(models.TextChoices):
        PORTAL = "PORTAL", "Candidate Portal"
        DIRECT_LINK = "DIRECT_LINK", "Direct Job Link"
        REFERRAL = "REFERRAL", "Employee Referral"
        TALENT_POOL = "TALENT_POOL", "Talent Pool"

    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="applications"
    )
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="applications")
    resume = models.ForeignKey(
        Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name="applications"
    )
    assigned_recruiter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_applications",
    )
    cover_letter = models.TextField(blank=True, default="")
    source = models.CharField(
        max_length=24, choices=SourceChoices.choices, default=SourceChoices.PORTAL, db_index=True
    )
    status = models.CharField(
        max_length=32, choices=StatusChoices.choices, default=StatusChoices.APPLIED, db_index=True
    )
    rejection_reason = models.TextField(blank=True, default="")
    applied_at = models.DateTimeField(auto_now_add=True, db_index=True)
    hired_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    withdrawn_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-applied_at"]
        indexes = [
            models.Index(fields=["job", "status"]),
            models.Index(fields=["candidate", "status"]),
        ]

    def __str__(self):
        return f"{self.candidate.full_name} -> {self.job.title} ({self.status})"


class ApplicationStatusHistory(TimeStampedModel):
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="status_history"
    )
    from_status = models.CharField(max_length=32, blank=True, default="")
    to_status = models.CharField(max_length=32)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="application_status_changes",
    )
    comment = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["created_at"]


class ApplicationAnswer(TimeStampedModel):
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="answers"
    )
    question = models.ForeignKey(
        ApplicationQuestion, on_delete=models.CASCADE, related_name="answers"
    )
    answer_text = models.TextField(blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["application", "question"], name="uniq_answer_per_app_question"
            )
        ]
