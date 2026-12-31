from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from apps.ai_matching.engine.taxonomy import normalize_skill_name
from apps.jobs.models import ApplicationQuestion, Job, JobAlert, JobReferral, JobSkill, SavedJob


class JobSkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobSkill
        fields = ["id", "name", "canonical_name", "is_required"]
        read_only_fields = ["id", "canonical_name"]


class ApplicationQuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApplicationQuestion
        fields = ["id", "question_text", "question_type", "options", "is_required", "order"]
        read_only_fields = ["id"]


class JobSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    company_slug = serializers.CharField(source="company.slug", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    recruiter_name = serializers.CharField(source="recruiter.full_name", read_only=True, default="")
    hiring_manager_name = serializers.CharField(
        source="hiring_manager.full_name", read_only=True, default=""
    )
    required_skills = serializers.ListField(
        child=serializers.CharField(max_length=120), write_only=True, required=False
    )
    preferred_skills = serializers.ListField(
        child=serializers.CharField(max_length=120), write_only=True, required=False
    )
    skills = JobSkillSerializer(many=True, read_only=True)
    questions = ApplicationQuestionSerializer(many=True, required=False)
    applications_count = serializers.IntegerField(source="applications.count", read_only=True)

    class Meta:
        model = Job
        fields = [
            "id",
            "company",
            "company_name",
            "company_slug",
            "department",
            "department_name",
            "recruiter",
            "recruiter_name",
            "hiring_manager",
            "hiring_manager_name",
            "title",
            "slug",
            "description",
            "responsibilities",
            "education_requirements",
            "min_experience",
            "max_experience",
            "employment_type",
            "work_mode",
            "salary_min",
            "salary_max",
            "currency",
            "location",
            "category",
            "industry",
            "experience_level",
            "views_count",
            "openings_count",
            "application_deadline",
            "status",
            "published_at",
            "closed_at",
            "required_skills",
            "preferred_skills",
            "skills",
            "questions",
            "applications_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "company",
            "slug",
            "published_at",
            "closed_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        min_exp = attrs.get("min_experience", getattr(self.instance, "min_experience", 0))
        max_exp = attrs.get("max_experience", getattr(self.instance, "max_experience", 10))
        if min_exp is not None and max_exp is not None and min_exp > max_exp:
            raise serializers.ValidationError({"max_experience": "Max experience must be >= min experience."})

        sal_min = attrs.get("salary_min", getattr(self.instance, "salary_min", None))
        sal_max = attrs.get("salary_max", getattr(self.instance, "salary_max", None))
        if sal_min is not None and sal_max is not None and sal_min > sal_max:
            raise serializers.ValidationError({"salary_max": "Max salary must be >= min salary."})
        return attrs

    def _sync_skills(self, job: Job, required_skills: list[str] | None, preferred_skills: list[str] | None):
        if required_skills is not None:
            job.skills.filter(is_required=True).delete()
            seen = set()
            for raw in required_skills:
                name = raw.strip()
                if not name:
                    continue
                canonical = normalize_skill_name(name)
                if canonical.lower() not in seen:
                    seen.add(canonical.lower())
                    JobSkill.objects.create(job=job, name=name, canonical_name=canonical, is_required=True)

        if preferred_skills is not None:
            job.skills.filter(is_required=False).delete()
            seen = set()
            for raw in preferred_skills:
                name = raw.strip()
                if not name:
                    continue
                canonical = normalize_skill_name(name)
                if canonical.lower() not in seen:
                    seen.add(canonical.lower())
                    JobSkill.objects.create(job=job, name=name, canonical_name=canonical, is_required=False)

    def _sync_questions(self, job: Job, questions_data: list[dict] | None):
        if questions_data is None:
            return
        job.questions.all().delete()
        for idx, q in enumerate(questions_data):
            ApplicationQuestion.objects.create(
                job=job,
                question_text=q["question_text"],
                question_type=q.get("question_type", ApplicationQuestion.QuestionTypeChoices.TEXT),
                options=q.get("options", []),
                is_required=q.get("is_required", True),
                order=q.get("order", idx),
            )

    @transaction.atomic
    def create(self, validated_data):
        req_skills = validated_data.pop("required_skills", [])
        pref_skills = validated_data.pop("preferred_skills", [])
        questions_data = validated_data.pop("questions", [])
        if validated_data.get("status") == Job.StatusChoices.PUBLISHED and not validated_data.get("published_at"):
            validated_data["published_at"] = timezone.now()
        job = super().create(validated_data)
        self._sync_skills(job, req_skills, pref_skills)
        self._sync_questions(job, questions_data)
        return job

    @transaction.atomic
    def update(self, instance, validated_data):
        req_skills = validated_data.pop("required_skills", None)
        pref_skills = validated_data.pop("preferred_skills", None)
        questions_data = validated_data.pop("questions", None)
        # Invalidate cached JD embedding when content changes
        if any(k in validated_data for k in ("title", "description", "responsibilities")) or req_skills is not None:
            validated_data["embedding_vector"] = None
        job = super().update(instance, validated_data)
        self._sync_skills(job, req_skills, pref_skills)
        self._sync_questions(job, questions_data)
        return job


class SavedJobSerializer(serializers.ModelSerializer):
    job_detail = JobSerializer(source="job", read_only=True)

    class Meta:
        model = SavedJob
        fields = ["id", "job", "job_detail", "created_at"]
        read_only_fields = ["id", "created_at"]


class JobAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobAlert
        fields = [
            "id",
            "name",
            "keywords",
            "location",
            "industry",
            "employment_type",
            "work_mode",
            "experience_level",
            "min_salary",
            "min_relevance_threshold",
            "frequency",
            "email_enabled",
            "in_app_enabled",
            "push_enabled",
            "is_paused",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class JobReferralSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True)
    company_name = serializers.CharField(source="job.company.name", read_only=True)
    referrer_name = serializers.CharField(source="referrer.full_name", read_only=True)

    class Meta:
        model = JobReferral
        fields = [
            "id",
            "job",
            "job_title",
            "company_name",
            "referrer",
            "referrer_name",
            "candidate_name",
            "candidate_email",
            "note",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "referrer", "status", "created_at"]
