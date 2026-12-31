from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils.text import slugify
from apps.common.models import SoftDeleteModel, TimeStampedModel


class Company(SoftDeleteModel):
    class SizeChoices(models.TextChoices):
        STARTUP = "1-10", "1-10 employees"
        SMALL = "11-50", "11-50 employees"
        MEDIUM = "51-200", "51-200 employees"
        LARGE = "201-1000", "201-1000 employees"
        ENTERPRISE = "1000+", "1000+ employees"

    name = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220, unique=True)
    description = models.TextField(blank=True, default="")
    industry = models.CharField(max_length=120, blank=True, default="")
    website = models.URLField(blank=True, default="")
    company_size = models.CharField(max_length=20, choices=SizeChoices.choices, default=SizeChoices.SMALL)
    location = models.CharField(max_length=200, blank=True, default="")
    logo_path = models.CharField(max_length=512, blank=True, default="")
    cover_image_path = models.CharField(max_length=512, blank=True, default="")
    culture = models.TextField(blank=True, default="")
    benefits = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    is_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Companies"

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name) or "company"
            slug = base
            counter = 1
            while Company.all_objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class CompanySettings(TimeStampedModel):
    company = models.OneToOneField(Company, on_delete=models.CASCADE, related_name="settings")
    allow_reapplication = models.BooleanField(default=False)
    reapplication_cooldown_days = models.PositiveIntegerField(default=90)
    require_offer_approval = models.BooleanField(default=True)
    data_retention_days = models.PositiveIntegerField(default=365)
    enable_ocr_parsing = models.BooleanField(default=True)
    # Explainable AI default weights (must sum to 1.00)
    ai_weight_required_skills = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.35"))
    ai_weight_preferred_skills = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.15"))
    ai_weight_semantic = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.25"))
    ai_weight_experience = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.15"))
    ai_weight_education = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.10"))

    def __str__(self):
        return f"Settings({self.company.name})"


class Department(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="departments")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["company", "name"], name="uniq_dept_per_company")
        ]

    def __str__(self):
        return f"{self.company.name} - {self.name}"


class Team(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="teams")
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="teams"
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default="")
    lead = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="led_teams"
    )

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["company", "name"], name="uniq_team_per_company")
        ]

    def __str__(self):
        return f"{self.company.name} - {self.name}"


class CompanyMembership(TimeStampedModel):
    class MemberRoleChoices(models.TextChoices):
        COMPANY_ADMIN = "COMPANY_ADMIN", "Company Admin"
        RECRUITER = "RECRUITER", "Recruiter"
        HIRING_MANAGER = "HIRING_MANAGER", "Hiring Manager"
        INTERVIEWER = "INTERVIEWER", "Interviewer"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="company_memberships"
    )
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="memberships")
    role_code = models.CharField(
        max_length=32, choices=MemberRoleChoices.choices, default=MemberRoleChoices.RECRUITER
    )
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="members"
    )
    team = models.ForeignKey(
        Team, on_delete=models.SET_NULL, null=True, blank=True, related_name="members"
    )
    job_title = models.CharField(max_length=120, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "company"], name="uniq_user_company_membership")
        ]

    def __str__(self):
        return f"{self.user.email} @ {self.company.name} ({self.role_code})"


class CompanyReview(TimeStampedModel):
    class ModerationStatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="reviews")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="company_reviews"
    )
    rating = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=160)
    pros = models.TextField(blank=True, default="")
    cons = models.TextField(blank=True, default="")
    role_title = models.CharField(max_length=120, blank=True, default="")
    is_verified_employee = models.BooleanField(default=False)
    moderation_status = models.CharField(
        max_length=20,
        choices=ModerationStatusChoices.choices,
        default=ModerationStatusChoices.APPROVED,
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["company", "author"], name="uniq_review_per_user_company"),
        ]
