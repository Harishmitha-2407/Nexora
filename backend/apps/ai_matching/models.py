from django.conf import settings
from django.db import models
from django.db.models import Q
from apps.candidates.models import CandidateProfile
from apps.common.models import TimeStampedModel
from apps.jobs.models import Job
from apps.resumes.models import Resume


class SkillTaxonomy(TimeStampedModel):
    canonical_name = models.CharField(max_length=120, unique=True)
    category = models.CharField(max_length=80, blank=True, default="Technical")
    aliases = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["canonical_name"]
        verbose_name_plural = "Skill Taxonomies"

    def __str__(self):
        return self.canonical_name


class AIModelVersion(TimeStampedModel):
    name = models.CharField(max_length=120, unique=True)
    embedding_model_name = models.CharField(max_length=200)
    scoring_formula_version = models.CharField(max_length=32, default="v1.0")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.scoring_formula_version})"


class CandidateJobMatch(TimeStampedModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="candidate_matches")
    candidate = models.ForeignKey(
        CandidateProfile, on_delete=models.CASCADE, related_name="job_matches"
    )
    resume = models.ForeignKey(
        Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name="job_matches"
    )
    model_version = models.ForeignKey(
        AIModelVersion, on_delete=models.SET_NULL, null=True, blank=True, related_name="matches"
    )

    overall_score = models.DecimalField(max_digits=5, decimal_places=2, db_index=True)
    required_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    preferred_skill_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    semantic_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    experience_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    education_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    matching_skills = models.JSONField(default=list, blank=True)
    missing_required_skills = models.JSONField(default=list, blank=True)
    preferred_skills_found = models.JSONField(default=list, blank=True)
    experience_gap_notes = models.TextField(blank=True, default="")
    areas_requiring_review = models.JSONField(default=list, blank=True)
    explanation_summary = models.TextField(blank=True, default="")
    score_breakdown = models.JSONField(default=dict, blank=True)
    ai_summary = models.TextField(blank=True, default="")
    suggested_interview_questions = models.JSONField(default=list, blank=True)

    # Human-in-the-loop override
    overridden_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    override_reason = models.TextField(blank=True, default="")
    overridden_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="match_overrides",
    )
    overridden_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-overall_score", "-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["job", "candidate"], name="uniq_match_job_candidate"),
            models.CheckConstraint(
                condition=Q(overall_score__gte=0) & Q(overall_score__lte=100),
                name="chk_match_overall_score_range",
            ),
        ]
        indexes = [
            models.Index(fields=["job", "-overall_score"]),
            models.Index(fields=["candidate", "-overall_score"]),
        ]

    @property
    def effective_score(self):
        return self.overridden_score if self.overridden_score is not None else self.overall_score

    def __str__(self):
        return f"{self.candidate.full_name} <-> {self.job.title}: {self.overall_score}%"
