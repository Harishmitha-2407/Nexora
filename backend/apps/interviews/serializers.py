from rest_framework import serializers
from apps.accounts.models import MEMBER_ROLES, RoleChoices
from apps.interviews.models import Interview, InterviewerAssignment, InterviewFeedback


class InterviewerAssignmentSerializer(serializers.ModelSerializer):
    interviewer_name = serializers.CharField(source="interviewer.full_name", read_only=True)
    interviewer_email = serializers.EmailField(source="interviewer.email", read_only=True)

    class Meta:
        model = InterviewerAssignment
        fields = ["id", "interviewer", "interviewer_name", "interviewer_email", "is_lead"]


class InterviewFeedbackSerializer(serializers.ModelSerializer):
    interviewer_name = serializers.CharField(source="interviewer.full_name", read_only=True)

    class Meta:
        model = InterviewFeedback
        fields = [
            "id",
            "interview",
            "interviewer",
            "interviewer_name",
            "technical_rating",
            "problem_solving_rating",
            "communication_rating",
            "experience_rating",
            "role_competency_rating",
            "overall_rating",
            "strengths",
            "areas_for_improvement",
            "comments",
            "recommendation",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "interview", "interviewer", "overall_rating", "created_at", "updated_at"]

    def validate(self, attrs):
        for field in (
            "technical_rating",
            "problem_solving_rating",
            "communication_rating",
            "experience_rating",
            "role_competency_rating",
        ):
            val = attrs.get(field)
            if val is not None and not (1 <= val <= 5):
                raise serializers.ValidationError({field: "Rating must be between 1 and 5."})
        return attrs


class InterviewSerializer(serializers.ModelSerializer):
    candidate_id = serializers.UUIDField(source="application.candidate_id", read_only=True)
    candidate_name = serializers.CharField(source="application.candidate.full_name", read_only=True)
    job_id = serializers.UUIDField(source="application.job_id", read_only=True)
    job_title = serializers.CharField(source="application.job.title", read_only=True)
    company_name = serializers.CharField(source="application.job.company.name", read_only=True)
    assignments = InterviewerAssignmentSerializer(many=True, read_only=True)
    feedback_entries = serializers.SerializerMethodField()

    class Meta:
        model = Interview
        fields = [
            "id",
            "application",
            "candidate_id",
            "candidate_name",
            "job_id",
            "job_title",
            "company_name",
            "interview_type",
            "mode",
            "status",
            "scheduled_start",
            "scheduled_end",
            "timezone_name",
            "meeting_link",
            "location",
            "instructions",
            "cancellation_reason",
            "assignments",
            "feedback_entries",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_feedback_entries(self, obj):
        request = self.context.get("request")
        if request and request.user.role_code in MEMBER_ROLES:
            return []  # Candidates/members never see confidential interviewer feedback
        return InterviewFeedbackSerializer(obj.feedback_entries.all(), many=True).data


class ScheduleInterviewSerializer(serializers.Serializer):
    application = serializers.UUIDField()
    interviewer_ids = serializers.ListField(child=serializers.UUIDField(), min_length=1)
    interview_type = serializers.ChoiceField(
        choices=Interview.TypeChoices.choices, default=Interview.TypeChoices.TECHNICAL
    )
    mode = serializers.ChoiceField(choices=Interview.ModeChoices.choices, default=Interview.ModeChoices.VIDEO)
    scheduled_start = serializers.DateTimeField()
    scheduled_end = serializers.DateTimeField()
    timezone_name = serializers.CharField(max_length=64, default="UTC")
    meeting_link = serializers.URLField(required=False, allow_blank=True, default="")
    location = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    instructions = serializers.CharField(required=False, allow_blank=True, default="")


class RescheduleInterviewSerializer(serializers.Serializer):
    scheduled_start = serializers.DateTimeField()
    scheduled_end = serializers.DateTimeField()
    meeting_link = serializers.URLField(required=False, allow_blank=True)
    location = serializers.CharField(max_length=255, required=False, allow_blank=True)
