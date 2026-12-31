from rest_framework import serializers
from apps.ai_matching.models import CandidateJobMatch
from apps.applications.models import Application, ApplicationAnswer, ApplicationStatusHistory


class ApplicationAnswerSerializer(serializers.ModelSerializer):
    question_text = serializers.CharField(source="question.question_text", read_only=True)

    class Meta:
        model = ApplicationAnswer
        fields = ["id", "question", "question_text", "answer_text"]


class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True, default="System")

    class Meta:
        model = ApplicationStatusHistory
        fields = ["id", "from_status", "to_status", "changed_by", "changed_by_name", "comment", "created_at"]


class ApplicationSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_email = serializers.EmailField(source="candidate.email", read_only=True)
    candidate_location = serializers.CharField(source="candidate.location", read_only=True)
    candidate_experience_years = serializers.DecimalField(
        source="candidate.total_experience_years", max_digits=4, decimal_places=1, read_only=True
    )
    job_title = serializers.CharField(source="job.title", read_only=True)
    job_slug = serializers.CharField(source="job.slug", read_only=True)
    company_name = serializers.CharField(source="job.company.name", read_only=True)
    department_id = serializers.UUIDField(source="job.department_id", read_only=True, default=None)
    department_name = serializers.CharField(source="job.department.name", read_only=True, default="")
    recruiter_name = serializers.CharField(
        source="assigned_recruiter.full_name", read_only=True, default=""
    )
    match_score = serializers.SerializerMethodField()
    answers = ApplicationAnswerSerializer(many=True, read_only=True)
    status_history = ApplicationStatusHistorySerializer(many=True, read_only=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "candidate",
            "candidate_name",
            "candidate_email",
            "candidate_location",
            "candidate_experience_years",
            "job",
            "job_title",
            "job_slug",
            "company_name",
            "department_id",
            "department_name",
            "resume",
            "assigned_recruiter",
            "recruiter_name",
            "cover_letter",
            "source",
            "status",
            "rejection_reason",
            "match_score",
            "answers",
            "status_history",
            "applied_at",
            "hired_at",
            "rejected_at",
            "withdrawn_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_match_score(self, obj):
        match = CandidateJobMatch.objects.filter(job_id=obj.job_id, candidate_id=obj.candidate_id).first()
        return float(match.effective_score) if match else None


class SubmitApplicationSerializer(serializers.Serializer):
    job = serializers.UUIDField()
    resume = serializers.UUIDField(required=False, allow_null=True)
    cover_letter = serializers.CharField(required=False, allow_blank=True, default="")
    source = serializers.ChoiceField(
        choices=Application.SourceChoices.choices, default=Application.SourceChoices.PORTAL
    )
    answers = serializers.ListField(child=serializers.DictField(), required=False, default=list)


class TransitionApplicationSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Application.StatusChoices.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")
    rejection_reason = serializers.CharField(required=False, allow_blank=True, default="")


class BulkTransitionSerializer(serializers.Serializer):
    application_ids = serializers.ListField(child=serializers.UUIDField(), min_length=1)
    status = serializers.ChoiceField(choices=Application.StatusChoices.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")
