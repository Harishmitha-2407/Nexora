from rest_framework import serializers
from apps.profiles.models import ProfilePrivacySetting, ProfileView


class ProfilePrivacySettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfilePrivacySetting
        fields = [
            "id",
            "profile_visibility",
            "show_email",
            "show_activity_status",
            "allow_recruiter_discovery",
            "track_profile_views",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]


class ProfileViewSerializer(serializers.ModelSerializer):
    viewer_name = serializers.CharField(source="viewer.full_name", read_only=True)
    viewer_role = serializers.CharField(source="viewer.role_code", read_only=True)

    class Meta:
        model = ProfileView
        fields = ["id", "viewer", "viewer_name", "viewer_role", "created_at"]
