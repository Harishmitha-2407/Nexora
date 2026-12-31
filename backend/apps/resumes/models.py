from django.db import models
from apps.candidates.models import CandidateProfile
from apps.common.models import SoftDeleteModel, TimeStampedModel


class Resume(SoftDeleteModel):
    class ParsingStatusChoices(models.TextChoices):
        UPLOADED = "UPLOADED", "Uploaded"
        PENDING = "PENDING", "Pending Processing"
        PROCESSING = "PROCESSING", "Processing"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed"

    candidate = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE, related_name="resumes")
    version_number = models.PositiveIntegerField(default=1)
    original_filename = models.CharField(max_length=255)
    file_path = models.CharField(max_length=512)
    file_extension = models.CharField(max_length=16)
    file_size_bytes = models.PositiveIntegerField()
    file_sha256 = models.CharField(max_length=64, db_index=True)
    is_primary = models.BooleanField(default=True)
    parsing_status = models.CharField(
        max_length=20,
        choices=ParsingStatusChoices.choices,
        default=ParsingStatusChoices.UPLOADED,
        db_index=True,
    )
    parsing_error = models.TextField(blank=True, default="")
    embedding_vector = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["-version_number", "-created_at"]
        indexes = [
            models.Index(fields=["candidate", "is_primary"]),
            models.Index(fields=["candidate", "file_sha256"]),
        ]

    def __str__(self):
        return f"{self.candidate.full_name} v{self.version_number} ({self.original_filename})"


class ResumeParseResult(TimeStampedModel):
    resume = models.OneToOneField(Resume, on_delete=models.CASCADE, related_name="parse_result")
    raw_text = models.TextField(blank=True, default="")
    extracted_name = models.CharField(max_length=150, blank=True, default="")
    extracted_email = models.EmailField(blank=True, default="")
    extracted_phone = models.CharField(max_length=40, blank=True, default="")
    extracted_skills = models.JSONField(default=list, blank=True)
    extracted_education = models.JSONField(default=list, blank=True)
    extracted_experience = models.JSONField(default=list, blank=True)
    extracted_companies = models.JSONField(default=list, blank=True)
    extracted_job_titles = models.JSONField(default=list, blank=True)
    extracted_certifications = models.JSONField(default=list, blank=True)
    extracted_projects = models.JSONField(default=list, blank=True)
    inferred_experience_years = models.DecimalField(
        max_digits=4, decimal_places=1, null=True, blank=True
    )
    extracted_links = models.JSONField(default=dict, blank=True)
    parser_engine = models.CharField(max_length=64, blank=True, default="")
    ocr_used = models.BooleanField(default=False)
    is_manually_verified = models.BooleanField(default=False)

    def __str__(self):
        return f"ParseResult({self.resume_id})"


class ResumeProcessingLog(TimeStampedModel):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="processing_logs")
    stage = models.CharField(max_length=64)
    status = models.CharField(max_length=32)
    message = models.TextField(blank=True, default="")
    duration_ms = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["created_at"]


class ResumeStudioDocument(SoftDeleteModel):
    class TemplateChoices(models.TextChoices):
        MODERN_TECH = "MODERN_TECH", "Modern Tech"
        MINIMAL_EXECUTIVE = "MINIMAL_EXECUTIVE", "Minimal Executive"
        FRESHER_PORTFOLIO = "FRESHER_PORTFOLIO", "Fresher Portfolio"

    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="studio_documents"
    )
    title = models.CharField(max_length=160)
    template_name = models.CharField(
        max_length=32, choices=TemplateChoices.choices, default=TemplateChoices.MODERN_TECH
    )
    target_role = models.CharField(max_length=160, blank=True, default="")
    content_json = models.JSONField(default=dict)

    class Meta:
        ordering = ["-updated_at"]
