from django.conf import settings
from django.db import models
from django.db.models import Q
from apps.candidates.models import CandidateProfile
from apps.common.models import TimeStampedModel
from apps.companies.models import Company
from apps.jobs.models import Job


class MatchingModelVersion(TimeStampedModel):
    name = models.CharField(max_length=120, unique=True)
    embedding_model = models.CharField(max_length=160)
    version = models.CharField(max_length=32, default="smartmatch-v1.0")
    weights_json = models.JSONField(default=dict)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.version})"


class CandidateJobPreference(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="job_preferences"
    )
    preferred_roles = models.JSONField(default=list, blank=True)
    preferred_skills = models.JSONField(default=list, blank=True)
    preferred_locations = models.JSONField(default=list, blank=True)
    preferred_industries = models.JSONField(default=list, blank=True)
    min_salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    experience_level = models.CharField(max_length=24, blank=True, default="")
    employment_type = models.CharField(max_length=24, blank=True, default="")
    work_mode = models.CharField(max_length=24, blank=True, default="")
    min_relevance_threshold = models.PositiveIntegerField(default=50)
    instant_alerts = models.BooleanField(default=True)
    daily_digest = models.BooleanField(default=True)
    weekly_digest = models.BooleanField(default=False)
    email_notifications = models.BooleanField(default=True)
    in_app_notifications = models.BooleanField(default=True)
    push_notifications = models.BooleanField(default=False)
    alerts_paused = models.BooleanField(default=False)

    def __str__(self):
        return f"Preferences({self.user.email})"


class JobRecommendation(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        SAVED = "SAVED", "Saved"
        APPLIED = "APPLIED", "Applied"
        DISMISSED = "DISMISSED", "Dismissed"

    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="smartmatch_job_recommendations"
    )
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="smartmatch_job_recommendations")
    model_version = models.ForeignKey(
        MatchingModelVersion, on_delete=models.SET_NULL, null=True, blank=True
    )

    match_score = models.DecimalField(max_digits=5, decimal_places=2, db_index=True)
    required_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    semantic_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    experience_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    project_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    preferred_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    location_workmode_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    matching_skills = models.JSONField(default=list)
    missing_skills = models.JSONField(default=list)
    preferred_skills_found = models.JSONField(default=list)
    explanation_points = models.JSONField(default=list)
    explanation_summary = models.TextField(blank=True, default="")
    matched_from_projects = models.BooleanField(default=False)
    matched_from_resume = models.BooleanField(default=False)

    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.ACTIVE, db_index=True
    )
    last_notified_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    last_notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-match_score", "-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["candidate", "job"], name="uniq_smartmatch_cand_job"),
            models.CheckConstraint(
                condition=Q(match_score__gte=0) & Q(match_score__lte=100),
                name="chk_smartmatch_job_score_range",
            ),
        ]
        indexes = [
            models.Index(fields=["candidate", "status", "-match_score"]),
            models.Index(fields=["job", "-match_score"]),
        ]


class CandidateRecommendation(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        NEW = "NEW", "New"
        REVIEWED = "REVIEWED", "Reviewed"
        SAVED = "SAVED", "Saved"
        SHORTLISTED = "SHORTLISTED", "Shortlisted"
        INVITED = "INVITED", "Invited to Apply"
        DISMISSED = "DISMISSED", "Dismissed"

    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name="smartmatch_candidate_recommendations"
    )
    job = models.ForeignKey(
        Job, on_delete=models.CASCADE, related_name="smartmatch_candidate_recommendations"
    )
    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="smartmatch_recruiter_recommendations"
    )
    model_version = models.ForeignKey(
        MatchingModelVersion, on_delete=models.SET_NULL, null=True, blank=True
    )

    match_score = models.DecimalField(max_digits=5, decimal_places=2, db_index=True)
    required_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    semantic_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    experience_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    project_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    preferred_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    location_workmode_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    matching_skills = models.JSONField(default=list)
    missing_skills = models.JSONField(default=list)
    explanation_points = models.JSONField(default=list)
    explanation_summary = models.TextField(blank=True, default="")

    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.NEW, db_index=True
    )
    last_notified_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    last_notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-match_score", "-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["job", "candidate"], name="uniq_smartmatch_recruiter_job_cand"),
            models.CheckConstraint(
                condition=Q(match_score__gte=0) & Q(match_score__lte=100),
                name="chk_smartmatch_cand_score_range",
            ),
        ]
        indexes = [
            models.Index(fields=["company", "status", "-match_score"]),
            models.Index(fields=["job", "-match_score"]),
        ]


class SmartMatchNotification(TimeStampedModel):
    class ChannelChoices(models.TextChoices):
        IN_APP = "IN_APP", "In-App"
        EMAIL = "EMAIL", "Email"
        PUSH = "PUSH", "Push"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="smartmatch_notifications"
    )
    job = models.ForeignKey(Job, on_delete=models.CASCADE, null=True, blank=True)
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, null=True, blank=True)
    channel = models.CharField(max_length=16, choices=ChannelChoices.choices)
    recommendation_score = models.DecimalField(max_digits=5, decimal_places=2)
    dedup_key = models.CharField(max_length=180, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class RecommendationHistory(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="recommendation_history"
    )
    direction = models.CharField(max_length=24)  # CANDIDATE_TO_JOB | RECRUITER_TO_CANDIDATE
    job = models.ForeignKey(Job, on_delete=models.CASCADE, null=True, blank=True)
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, null=True, blank=True)
    match_score = models.DecimalField(max_digits=5, decimal_places=2)
    event = models.CharField(max_length=64)
    details = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]


class MatchingTaskLog(TimeStampedModel):
    trigger_type = models.CharField(max_length=64, db_index=True)
    target_id = models.CharField(max_length=128, db_index=True)
    status = models.CharField(max_length=24, default="STARTED")
    processed_count = models.PositiveIntegerField(default=0)
    duration_ms = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
