from rest_framework import serializers
from apps.applications.models import Application
from apps.candidates.models import ConsentRecord
from apps.jobs.models import SavedJob
from apps.smartmatch.models import (
    CandidateJobPreference,
    CandidateRecommendation,
    JobRecommendation,
    MatchingModelVersion,
    RecommendationHistory,
)

FAIRNESS_DISCLAIMER = (
    "Relevance percentage measures alignment across skills, experience, projects, and preferences. "
    "It does not predict hiring probability and excludes protected characteristics."
)


class MatchingModelVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MatchingModelVersion
        fields = ["id", "name", "embedding_model", "version", "weights_json", "is_active", "created_at"]


class CandidateJobPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateJobPreference
        fields = [
            "id",
            "preferred_roles",
            "preferred_skills",
            "preferred_locations",
            "preferred_industries",
            "min_salary",
            "experience_level",
            "employment_type",
            "work_mode",
            "min_relevance_threshold",
            "instant_alerts",
            "daily_digest",
            "weekly_digest",
            "email_notifications",
            "in_app_notifications",
            "push_notifications",
            "alerts_paused",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_min_relevance_threshold(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Minimum relevance threshold must be between 0 and 100.")
        return value


class JobRecommendationSerializer(serializers.ModelSerializer):
    job_slug = serializers.CharField(source="job.slug", read_only=True)
    job_title = serializers.CharField(source="job.title", read_only=True)
    company_id = serializers.UUIDField(source="job.company_id", read_only=True)
    company_name = serializers.CharField(source="job.company.name", read_only=True)
    company_slug = serializers.CharField(source="job.company.slug", read_only=True)
    company_industry = serializers.CharField(source="job.company.industry", read_only=True)
    location = serializers.CharField(source="job.location", read_only=True)
    employment_type = serializers.CharField(source="job.employment_type", read_only=True)
    work_mode = serializers.CharField(source="job.work_mode", read_only=True)
    experience_level = serializers.CharField(source="job.experience_level", read_only=True)
    min_experience = serializers.IntegerField(source="job.min_experience", read_only=True)
    max_experience = serializers.IntegerField(source="job.max_experience", read_only=True)
    salary_min = serializers.DecimalField(
        source="job.salary_min", max_digits=12, decimal_places=2, read_only=True
    )
    salary_max = serializers.DecimalField(
        source="job.salary_max", max_digits=12, decimal_places=2, read_only=True
    )
    currency = serializers.CharField(source="job.currency", read_only=True)
    application_deadline = serializers.DateField(source="job.application_deadline", read_only=True)
    published_at = serializers.DateTimeField(source="job.published_at", read_only=True)
    required_skills = serializers.SerializerMethodField()
    preferred_skills = serializers.SerializerMethodField()
    model_version_tag = serializers.CharField(source="model_version.version", read_only=True, default="smartmatch-v1.0")
    is_saved = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    fairness_note = serializers.SerializerMethodField()

    class Meta:
        model = JobRecommendation
        fields = [
            "id",
            "job",
            "job_slug",
            "job_title",
            "company_id",
            "company_name",
            "company_slug",
            "company_industry",
            "location",
            "employment_type",
            "work_mode",
            "experience_level",
            "min_experience",
            "max_experience",
            "salary_min",
            "salary_max",
            "currency",
            "application_deadline",
            "published_at",
            "required_skills",
            "preferred_skills",
            "match_score",
            "required_skill_score",
            "semantic_score",
            "experience_score",
            "project_score",
            "preferred_skill_score",
            "location_workmode_score",
            "matching_skills",
            "missing_skills",
            "preferred_skills_found",
            "explanation_points",
            "explanation_summary",
            "matched_from_projects",
            "matched_from_resume",
            "model_version_tag",
            "status",
            "is_saved",
            "has_applied",
            "fairness_note",
            "created_at",
            "updated_at",
        ]

    def get_required_skills(self, obj):
        return [s.canonical_name for s in obj.job.skills.all() if s.is_required]

    def get_preferred_skills(self, obj):
        return [s.canonical_name for s in obj.job.skills.all() if not s.is_required]

    def get_is_saved(self, obj):
        saved_ids = self.context.get("saved_job_ids")
        if saved_ids is not None:
            return obj.job_id in saved_ids or obj.status == JobRecommendation.StatusChoices.SAVED
        return obj.status == JobRecommendation.StatusChoices.SAVED or SavedJob.objects.filter(
            user=obj.candidate.user, job_id=obj.job_id
        ).exists()

    def get_has_applied(self, obj):
        applied_ids = self.context.get("applied_job_ids")
        if applied_ids is not None:
            return obj.job_id in applied_ids or obj.status == JobRecommendation.StatusChoices.APPLIED
        return obj.status == JobRecommendation.StatusChoices.APPLIED or Application.objects.filter(
            candidate=obj.candidate, job_id=obj.job_id
        ).exists()

    def get_fairness_note(self, _obj):
        return FAIRNESS_DISCLAIMER


class CandidateRecommendationSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True)
    job_slug = serializers.CharField(source="job.slug", read_only=True)
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_headline = serializers.CharField(source="candidate.headline", read_only=True)
    candidate_location = serializers.CharField(source="candidate.location", read_only=True)
    total_experience_years = serializers.DecimalField(
        source="candidate.total_experience_years", max_digits=4, decimal_places=1, read_only=True
    )
    preferred_work_mode = serializers.CharField(source="candidate.preferred_work_mode", read_only=True)
    open_to_work = serializers.BooleanField(source="candidate.open_to_work", read_only=True)
    notice_period_days = serializers.IntegerField(source="candidate.notice_period_days", read_only=True)
    skills = serializers.SerializerMethodField()
    projects_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    application_id = serializers.SerializerMethodField()
    application_status = serializers.SerializerMethodField()
    can_invite = serializers.SerializerMethodField()
    can_view_contact_details = serializers.SerializerMethodField()
    candidate_email = serializers.SerializerMethodField()
    model_version_tag = serializers.CharField(source="model_version.version", read_only=True, default="smartmatch-v1.0")
    fairness_note = serializers.SerializerMethodField()

    class Meta:
        model = CandidateRecommendation
        fields = [
            "id",
            "company",
            "job",
            "job_title",
            "job_slug",
            "candidate",
            "candidate_name",
            "candidate_headline",
            "candidate_location",
            "total_experience_years",
            "preferred_work_mode",
            "open_to_work",
            "notice_period_days",
            "skills",
            "projects_count",
            "match_score",
            "required_skill_score",
            "semantic_score",
            "experience_score",
            "project_score",
            "preferred_skill_score",
            "location_workmode_score",
            "matching_skills",
            "missing_skills",
            "explanation_points",
            "explanation_summary",
            "model_version_tag",
            "status",
            "has_applied",
            "application_id",
            "application_status",
            "can_invite",
            "can_view_contact_details",
            "candidate_email",
            "fairness_note",
            "created_at",
            "updated_at",
        ]

    def get_skills(self, obj):
        return [s.canonical_name for s in obj.candidate.skills.all()]

    def get_projects_count(self, obj):
        return obj.candidate.projects.count()

    def _get_job_application(self, obj):
        app_map = self.context.get("job_application_map")
        if app_map is not None:
            return app_map.get((obj.candidate_id, obj.job_id))
        return (
            Application.objects.filter(candidate=obj.candidate, job=obj.job)
            .order_by("-applied_at")
            .first()
        )

    def _has_company_application(self, obj) -> bool:
        app_map = self.context.get("company_applied_candidate_ids")
        if app_map is not None:
            return obj.candidate_id in app_map
        return Application.objects.filter(
            candidate=obj.candidate, job__company=obj.company
        ).exists()

    def _has_contact_consent(self, obj) -> bool:
        if self._has_company_application(obj):
            return True
        consent_ids = self.context.get("recruiter_contact_candidate_ids")
        if consent_ids is not None:
            return obj.candidate_id in consent_ids
        return ConsentRecord.objects.filter(
            candidate=obj.candidate,
            consent_type=ConsentRecord.ConsentTypeChoices.RECRUITER_CONTACT,
            granted=True,
        ).exists()

    def get_has_applied(self, obj):
        app = self._get_job_application(obj)
        return app is not None and app.status not in {
            Application.StatusChoices.WITHDRAWN,
            Application.StatusChoices.REJECTED,
        }

    def get_application_id(self, obj):
        app = self._get_job_application(obj)
        return str(app.id) if app else None

    def get_application_status(self, obj):
        app = self._get_job_application(obj)
        return app.status if app else None

    def get_can_invite(self, obj):
        return (not self.get_has_applied(obj)) and self._has_contact_consent(obj)

    def get_can_view_contact_details(self, obj):
        return self._has_contact_consent(obj)

    def get_candidate_email(self, obj):
        if self._has_contact_consent(obj):
            return obj.candidate.email
        return None

    def get_fairness_note(self, _obj):
        return FAIRNESS_DISCLAIMER


class RecommendationHistorySerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True, default="")
    company_name = serializers.CharField(source="job.company.name", read_only=True, default="")
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True, default="")

    class Meta:
        model = RecommendationHistory
        fields = [
            "id",
            "direction",
            "job",
            "job_title",
            "company_name",
            "candidate",
            "candidate_name",
            "match_score",
            "event",
            "details",
            "created_at",
        ]
