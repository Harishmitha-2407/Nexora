from decimal import Decimal
from rest_framework import serializers
from apps.ai_matching.models import CandidateJobMatch, SkillTaxonomy


class SkillTaxonomySerializer(serializers.ModelSerializer):
    class Meta:
        model = SkillTaxonomy
        fields = ["id", "canonical_name", "category", "aliases", "created_at"]
        read_only_fields = ["id", "created_at"]


class CandidateJobMatchSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_email = serializers.EmailField(source="candidate.email", read_only=True)
    candidate_location = serializers.CharField(source="candidate.location", read_only=True)
    candidate_experience_years = serializers.DecimalField(
        source="candidate.total_experience_years", max_digits=4, decimal_places=1, read_only=True
    )
    job_title = serializers.CharField(source="job.title", read_only=True)
    job_slug = serializers.CharField(source="job.slug", read_only=True)
    company_name = serializers.CharField(source="job.company.name", read_only=True)
    model_version_name = serializers.CharField(
        source="model_version.name", read_only=True, default=""
    )
    effective_score = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)

    class Meta:
        model = CandidateJobMatch
        fields = [
            "id",
            "job",
            "job_title",
            "job_slug",
            "company_name",
            "candidate",
            "candidate_name",
            "candidate_email",
            "candidate_location",
            "candidate_experience_years",
            "resume",
            "model_version_name",
            "overall_score",
            "effective_score",
            "required_skill_score",
            "preferred_skill_score",
            "semantic_score",
            "experience_score",
            "education_score",
            "matching_skills",
            "missing_required_skills",
            "preferred_skills_found",
            "experience_gap_notes",
            "areas_requiring_review",
            "explanation_summary",
            "score_breakdown",
            "ai_summary",
            "suggested_interview_questions",
            "overridden_score",
            "override_reason",
            "overridden_by",
            "overridden_at",
            "updated_at",
        ]
        read_only_fields = fields


class MatchOverrideSerializer(serializers.Serializer):
    overridden_score = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0"), max_value=Decimal("100")
    )
    override_reason = serializers.CharField(min_length=5, max_length=1000)
