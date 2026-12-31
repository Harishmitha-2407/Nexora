from rest_framework import serializers
from apps.career_ai.models import (
    AIConversation,
    AIMessage,
    BrainGameAttempt,
    CareerChallenge,
    CareerChallengeSubmission,
    CareerRoadmap,
    MockInterview,
    MockInterviewQuestion,
    RoadmapMilestone,
    SkillGapAnalysis,
)


class SkillGapAnalysisSerializer(serializers.ModelSerializer):
    class Meta:
        model = SkillGapAnalysis
        fields = [
            "id",
            "target_job",
            "target_role",
            "existing_skills",
            "missing_skills",
            "related_skills",
            "learning_recommendations",
            "coverage_percentage",
            "created_at",
        ]


class RoadmapMilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoadmapMilestone
        fields = ["id", "order", "title", "description", "suggested_project", "is_completed"]


class CareerRoadmapSerializer(serializers.ModelSerializer):
    milestones = RoadmapMilestoneSerializer(many=True, read_only=True)
    progress_percentage = serializers.SerializerMethodField()

    class Meta:
        model = CareerRoadmap
        fields = ["id", "career_goal", "current_level", "target_skills", "milestones", "progress_percentage", "created_at"]

    def get_progress_percentage(self, obj) -> int:
        total = obj.milestones.count()
        if not total:
            return 0
        done = obj.milestones.filter(is_completed=True).count()
        return round((done / total) * 100)


class MockInterviewQuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MockInterviewQuestion
        fields = ["id", "order", "question_text", "user_answer", "ai_feedback", "suggested_improvements"]


class MockInterviewSerializer(serializers.ModelSerializer):
    questions = MockInterviewQuestionSerializer(many=True, read_only=True)

    class Meta:
        model = MockInterview
        fields = ["id", "target_role", "interview_type", "status", "overall_feedback", "questions", "created_at"]


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ["id", "sender", "content", "provider", "created_at"]


class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = ["id", "title", "messages", "updated_at"]


class CareerChallengeSerializer(serializers.ModelSerializer):
    submission_count = serializers.IntegerField(source="submissions.count", read_only=True)

    class Meta:
        model = CareerChallenge
        fields = ["id", "title", "category", "difficulty", "description", "skills_tested", "submission_count", "created_at"]


class CareerChallengeSubmissionSerializer(serializers.ModelSerializer):
    challenge_title = serializers.CharField(source="challenge.title", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = CareerChallengeSubmission
        fields = [
            "id",
            "challenge",
            "challenge_title",
            "user",
            "user_name",
            "github_url",
            "live_demo_url",
            "notes",
            "status",
            "reviewer_feedback",
            "created_at",
        ]
        read_only_fields = ["id", "user", "status", "reviewer_feedback", "created_at"]


class BrainGameAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = BrainGameAttempt
        fields = [
            "id",
            "game_type",
            "puzzle_id",
            "puzzle_title",
            "solved",
            "score",
            "attempts_used",
            "time_seconds",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]
