from decimal import Decimal
from django.conf import settings
from django.db import models
from apps.common.models import SoftDeleteModel, TimeStampedModel
from apps.companies.models import Company


class CandidateProfile(SoftDeleteModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="candidate_profile"
    )
    full_name = models.CharField(max_length=150, db_index=True)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=32, blank=True, default="")
    location = models.CharField(max_length=200, blank=True, default="", db_index=True)
    headline = models.CharField(max_length=200, blank=True, default="")
    current_position = models.CharField(max_length=200, blank=True, default="")
    summary = models.TextField(blank=True, default="")
    total_experience_years = models.DecimalField(
        max_digits=4, decimal_places=1, default=Decimal("0.0"), db_index=True
    )
    photo_path = models.CharField(max_length=512, blank=True, default="")
    cover_image_path = models.CharField(max_length=512, blank=True, default="")
    portfolio_url = models.URLField(blank=True, default="")
    linkedin_url = models.URLField(blank=True, default="")
    github_url = models.URLField(blank=True, default="")
    preferred_locations = models.JSONField(default=list, blank=True)
    preferred_employment_type = models.CharField(max_length=30, blank=True, default="FULL_TIME")
    preferred_work_mode = models.CharField(max_length=20, blank=True, default="HYBRID")
    open_to_work = models.BooleanField(default=True)
    is_fresher = models.BooleanField(default=False, db_index=True)
    profile_frame = models.CharField(max_length=32, blank=True, default="NONE")
    profile_tagline = models.CharField(max_length=60, blank=True, default="")
    is_profile_published = models.BooleanField(default=True)
    username = models.CharField(max_length=80, blank=True, default="", db_index=True)
    country = models.CharField(max_length=100, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    website_url = models.URLField(blank=True, default="")
    career_objective = models.TextField(blank=True, default="")
    career_goal = models.CharField(max_length=200, blank=True, default="")
    technical_interests = models.JSONField(default=list, blank=True)
    areas_of_expertise = models.JSONField(default=list, blank=True)
    languages = models.JSONField(default=list, blank=True)
    achievements = models.JSONField(default=list, blank=True)
    volunteer_experience = models.JSONField(default=list, blank=True)
    publications = models.JSONField(default=list, blank=True)
    awards = models.JSONField(default=list, blank=True)
    courses = models.JSONField(default=list, blank=True)
    professional_memberships = models.JSONField(default=list, blank=True)
    personal_interests = models.JSONField(default=list, blank=True)
    notice_period_days = models.PositiveIntegerField(null=True, blank=True)
    expected_salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_currency = models.CharField(max_length=10, default="USD")
    embedding_vector = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.email})"

    def compute_completeness(self) -> int:
        # Never force private fields (like phone or expected salary) to hit 100%
        checks = [
            bool(self.full_name),
            bool(self.headline),
            bool(self.location or self.city or self.country),
            bool(self.summary or self.career_objective),
            self.skills.exists(),
            self.experience_entries.exists() or self.projects.exists(),
            self.education_entries.exists(),
            self.resumes.filter(is_deleted=False).exists(),
            bool(self.linkedin_url or self.github_url or self.portfolio_url or self.website_url),
        ]
        return int(round((sum(1 for c in checks if c) / len(checks)) * 100))

    def missing_profile_sections(self) -> list[str]:
        gaps = []
        if not self.headline:
            gaps.append("Professional headline")
        if not (self.location or self.city):
            gaps.append("City or preferred location")
        if not (self.summary or self.career_objective):
            gaps.append("About bio or career objective")
        if not self.skills.exists():
            gaps.append("Skills & proficiency levels")
        if not (self.experience_entries.exists() or self.projects.exists()):
            gaps.append("Work experience or portfolio projects")
        if not self.education_entries.exists():
            gaps.append("Education history")
        if not self.resumes.filter(is_deleted=False).exists():
            gaps.append("Primary resume upload")
        if not (self.linkedin_url or self.github_url or self.portfolio_url or self.website_url):
            gaps.append("Portfolio / LinkedIn / GitHub link")
        return gaps


class CandidateSkill(TimeStampedModel):
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="skills")
    name = models.CharField(max_length=120)
    canonical_name = models.CharField(max_length=120, db_index=True)
    category = models.CharField(max_length=40, blank=True, default="TECHNICAL")
    proficiency_level = models.CharField(max_length=30, blank=True, default="INTERMEDIATE")
    years_of_experience = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "canonical_name"]
        constraints = [
            models.UniqueConstraint(fields=["candidate", "canonical_name"], name="uniq_candidate_skill")
        ]


class Education(TimeStampedModel):
    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="education_entries"
    )
    institution = models.CharField(max_length=200)
    degree = models.CharField(max_length=150)
    field_of_study = models.CharField(max_length=150, blank=True, default="")
    department = models.CharField(max_length=150, blank=True, default="")
    specialization = models.CharField(max_length=150, blank=True, default="")
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    grade = models.CharField(max_length=60, blank=True, default="")
    description = models.TextField(blank=True, default="")
    academic_achievements = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-end_date", "-start_date"]


class Experience(TimeStampedModel):
    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="experience_entries"
    )
    company_name = models.CharField(max_length=200)
    job_title = models.CharField(max_length=150)
    employment_type = models.CharField(max_length=40, blank=True, default="FULL_TIME")
    location = models.CharField(max_length=150, blank=True, default="")
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    is_current = models.BooleanField(default=False)
    description = models.TextField(blank=True, default="")
    responsibilities = models.TextField(blank=True, default="")
    achievements = models.TextField(blank=True, default="")
    technologies_used = models.JSONField(default=list, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "-is_current", "-end_date", "-start_date"]


class Certification(TimeStampedModel):
    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="certifications"
    )
    name = models.CharField(max_length=200)
    issuing_organization = models.CharField(max_length=200, blank=True, default="")
    issue_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    credential_url = models.URLField(blank=True, default="")
    achievement_description = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-issue_date"]


class Project(TimeStampedModel):
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="projects")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    technologies = models.JSONField(default=list, blank=True)
    role_and_contribution = models.CharField(max_length=200, blank=True, default="")
    start_date = models.DateField(null=True, blank=True)
    completion_date = models.DateField(null=True, blank=True)
    is_team_project = models.BooleanField(default=False)
    project_url = models.URLField(blank=True, default="")
    github_url = models.URLField(blank=True, default="")
    live_demo_url = models.URLField(blank=True, default="")
    screenshots = models.JSONField(default=list, blank=True)
    contribution_details = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]


class TalentPool(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="talent_pools")
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="created_talent_pools"
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["company", "name"], name="uniq_talent_pool_per_company")
        ]


class TalentPoolMember(TimeStampedModel):
    pool = models.ForeignKey(TalentPool, on_delete=models.CASCADE, related_name="members")
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="talent_pools")
    added_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="added_pool_members"
    )
    notes = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["pool", "candidate"], name="uniq_candidate_in_talent_pool")
        ]


class CandidateTag(TimeStampedModel):
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="tags")
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="candidate_tags")
    name = models.CharField(max_length=64, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="created_candidate_tags"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["candidate", "company", "name"], name="uniq_candidate_tag_company")
        ]


class CandidateNote(TimeStampedModel):
    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="notes")
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="candidate_notes")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="candidate_notes"
    )
    application_id = models.UUIDField(null=True, blank=True, db_index=True)
    content = models.TextField()
    is_private = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]


class ConsentRecord(TimeStampedModel):
    class ConsentTypeChoices(models.TextChoices):
        DATA_PROCESSING = "DATA_PROCESSING", "Data Processing"
        TALENT_POOL = "TALENT_POOL", "Talent Pool Discovery"
        JOB_ALERTS = "JOB_ALERTS", "Job Alerts"
        RECRUITER_CONTACT = "RECRUITER_CONTACT", "Recruiter Communication"

    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="consents")
    consent_type = models.CharField(max_length=32, choices=ConsentTypeChoices.choices)
    granted = models.BooleanField(default=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["candidate", "consent_type"], name="uniq_candidate_consent_type")
        ]


class SavedSearch(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="saved_searches")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_searches"
    )
    name = models.CharField(max_length=150)
    query_params = models.JSONField(default=dict)
    is_semantic = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]
