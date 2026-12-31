import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils.text import slugify
from apps.common.models import SoftDeleteModel, TimeStampedModel
from apps.companies.models import Company, Department


class Job(SoftDeleteModel):
    class EmploymentTypeChoices(models.TextChoices):
        FULL_TIME = "FULL_TIME", "Full-time"
        PART_TIME = "PART_TIME", "Part-time"
        INTERNSHIP = "INTERNSHIP", "Internship"
        CONTRACT = "CONTRACT", "Contract"
        TEMPORARY = "TEMPORARY", "Temporary"

    class WorkModeChoices(models.TextChoices):
        ON_SITE = "ON_SITE", "On-site"
        REMOTE = "REMOTE", "Remote"
        HYBRID = "HYBRID", "Hybrid"

    class StatusChoices(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PUBLISHED = "PUBLISHED", "Published"
        PAUSED = "PAUSED", "Paused"
        CLOSED = "CLOSED", "Closed"
        ARCHIVED = "ARCHIVED", "Archived"

    class ExperienceLevelChoices(models.TextChoices):
        FRESHER = "FRESHER", "Fresher / Entry-Level"
        JUNIOR = "JUNIOR", "Junior (1-3 yrs)"
        MID = "MID", "Mid-Level (3-6 yrs)"
        SENIOR = "SENIOR", "Senior (6+ yrs)"
        LEAD = "LEAD", "Lead / Principal"

    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="jobs")
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="jobs"
    )
    recruiter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recruiter_jobs",
    )
    hiring_manager = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hiring_manager_jobs",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_jobs",
    )

    title = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    description = models.TextField()
    responsibilities = models.TextField(blank=True, default="")
    education_requirements = models.CharField(max_length=255, blank=True, default="")

    min_experience = models.DecimalField(max_digits=4, decimal_places=1, default=Decimal("0.0"))
    max_experience = models.DecimalField(max_digits=4, decimal_places=1, default=Decimal("10.0"))
    employment_type = models.CharField(
        max_length=20, choices=EmploymentTypeChoices.choices, default=EmploymentTypeChoices.FULL_TIME
    )
    work_mode = models.CharField(
        max_length=20, choices=WorkModeChoices.choices, default=WorkModeChoices.HYBRID
    )
    salary_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_max = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=10, default="USD")
    location = models.CharField(max_length=200, blank=True, default="", db_index=True)
    category = models.CharField(max_length=100, blank=True, default="Engineering", db_index=True)
    industry = models.CharField(max_length=100, blank=True, default="", db_index=True)
    experience_level = models.CharField(
        max_length=20,
        choices=ExperienceLevelChoices.choices,
        default=ExperienceLevelChoices.MID,
        db_index=True,
    )
    views_count = models.PositiveIntegerField(default=0)
    openings_count = models.PositiveIntegerField(default=1)
    application_deadline = models.DateField(null=True, blank=True, db_index=True)
    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.DRAFT, db_index=True
    )
    published_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    embedding_vector = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["company", "status", "created_at"]),
            models.Index(fields=["status", "application_deadline"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(min_experience__lte=models.F("max_experience")),
                name="chk_job_exp_range",
            ),
            models.CheckConstraint(
                condition=Q(salary_min__isnull=True)
                | Q(salary_max__isnull=True)
                | Q(salary_min__lte=models.F("salary_max")),
                name="chk_job_salary_range",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:180] or "job"
            suffix = str(uuid.uuid4())[:8]
            self.slug = f"{base}-{suffix}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} ({self.company.name})"


class JobSkill(TimeStampedModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="skills")
    name = models.CharField(max_length=120)
    canonical_name = models.CharField(max_length=120, db_index=True)
    is_required = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-is_required", "canonical_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["job", "canonical_name", "is_required"],
                name="uniq_job_skill_type",
            )
        ]

    def __str__(self):
        kind = "Required" if self.is_required else "Preferred"
        return f"{self.canonical_name} ({kind})"


class ApplicationQuestion(TimeStampedModel):
    class QuestionTypeChoices(models.TextChoices):
        TEXT = "TEXT", "Text"
        YES_NO = "YES_NO", "Yes/No"
        SINGLE_CHOICE = "SINGLE_CHOICE", "Single Choice"
        NUMBER = "NUMBER", "Number"

    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="questions")
    question_text = models.CharField(max_length=500)
    question_type = models.CharField(
        max_length=20, choices=QuestionTypeChoices.choices, default=QuestionTypeChoices.TEXT
    )
    options = models.JSONField(default=list, blank=True)
    is_required = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "created_at"]

    def __str__(self):
        return self.question_text[:60]


class SavedJob(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs")
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="saved_by")

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "job"], name="uniq_saved_job_user")]


class JobAlert(TimeStampedModel):
    class FrequencyChoices(models.TextChoices):
        INSTANT = "INSTANT", "Instant"
        DAILY = "DAILY", "Daily"
        WEEKLY = "WEEKLY", "Weekly"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="job_alerts")
    name = models.CharField(max_length=150)
    keywords = models.CharField(max_length=200, blank=True, default="")
    location = models.CharField(max_length=150, blank=True, default="")
    industry = models.CharField(max_length=120, blank=True, default="")
    employment_type = models.CharField(max_length=30, blank=True, default="")
    work_mode = models.CharField(max_length=20, blank=True, default="")
    experience_level = models.CharField(max_length=20, blank=True, default="")
    min_salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    min_relevance_threshold = models.PositiveIntegerField(default=60)
    frequency = models.CharField(
        max_length=16, choices=FrequencyChoices.choices, default=FrequencyChoices.DAILY
    )
    email_enabled = models.BooleanField(default=True)
    in_app_enabled = models.BooleanField(default=True)
    push_enabled = models.BooleanField(default=False)
    is_paused = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)


class JobReferral(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        SUBMITTED = "SUBMITTED", "Submitted"
        REVIEWED = "REVIEWED", "Reviewed"
        APPLIED = "APPLIED", "Candidate Applied"

    referrer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_referrals"
    )
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="referrals")
    candidate_name = models.CharField(max_length=150)
    candidate_email = models.EmailField()
    note = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20, choices=StatusChoices.choices, default=StatusChoices.SUBMITTED
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["referrer", "job", "candidate_email"], name="uniq_referral")
        ]
