from rest_framework import serializers
from apps.moderation.models import ModerationAction, Report


class ModerationActionSerializer(serializers.ModelSerializer):
    moderator_name = serializers.CharField(source="moderator.full_name", read_only=True, default="")

    class Meta:
        model = ModerationAction
        fields = ["id", "action_type", "moderator", "moderator_name", "notes", "created_at"]


class ReportSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source="reporter.full_name", read_only=True)
    actions = ModerationActionSerializer(many=True, read_only=True)

    class Meta:
        model = Report
        fields = [
            "id",
            "reporter",
            "reporter_name",
            "target_type",
            "target_id",
            "reason",
            "details",
            "status",
            "actions",
            "created_at",
        ]
        read_only_fields = ["id", "reporter", "status", "created_at"]
