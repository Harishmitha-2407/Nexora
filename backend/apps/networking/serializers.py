from rest_framework import serializers
from apps.networking.models import Connection, Follow, SkillEndorsement, UserBlock


class ConnectionSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.full_name", read_only=True)
    requester_role = serializers.CharField(source="requester.role_code", read_only=True)
    receiver_name = serializers.CharField(source="receiver.full_name", read_only=True)
    receiver_role = serializers.CharField(source="receiver.role_code", read_only=True)

    class Meta:
        model = Connection
        fields = [
            "id",
            "requester",
            "requester_name",
            "requester_role",
            "receiver",
            "receiver_name",
            "receiver_role",
            "status",
            "message",
            "created_at",
        ]
        read_only_fields = ["id", "requester", "status", "created_at"]


class FollowSerializer(serializers.ModelSerializer):
    following_user_name = serializers.CharField(source="following_user.full_name", read_only=True, default="")
    following_company_name = serializers.CharField(source="following_company.name", read_only=True, default="")

    class Meta:
        model = Follow
        fields = [
            "id",
            "following_user",
            "following_user_name",
            "following_company",
            "following_company_name",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class SkillEndorsementSerializer(serializers.ModelSerializer):
    endorser_name = serializers.CharField(source="endorser.full_name", read_only=True)

    class Meta:
        model = SkillEndorsement
        fields = ["id", "endorser", "endorser_name", "skill", "note", "created_at"]
        read_only_fields = ["id", "endorser", "created_at"]


class UserBlockSerializer(serializers.ModelSerializer):
    blocked_name = serializers.CharField(source="blocked.full_name", read_only=True)

    class Meta:
        model = UserBlock
        fields = ["id", "blocked", "blocked_name", "reason", "created_at"]
        read_only_fields = ["id", "created_at"]
