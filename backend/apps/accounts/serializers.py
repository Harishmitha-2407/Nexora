from rest_framework import serializers
from apps.accounts.models import (
    MEMBER_ROLES,
    AccountDeletionRequest,
    Permission,
    Role,
    RoleChoices,
    SystemConfiguration,
    User,
    UserSession,
)
from apps.accounts.permissions import get_user_membership


class PermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Permission
        fields = ["id", "code", "name", "module", "description"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = PermissionSerializer(many=True, read_only=True)

    class Meta:
        model = Role
        fields = ["id", "code", "name", "description", "permissions"]


class UserSerializer(serializers.ModelSerializer):
    company_id = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "role_code",
            "is_active",
            "is_verified",
            "onboarding_completed",
            "timezone_name",
            "company_id",
            "company_name",
            "last_login",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "email",
            "role_code",
            "is_active",
            "is_verified",
            "last_login",
            "created_at",
        ]

    def get_company_id(self, obj):
        membership = get_user_membership(obj)
        return str(membership.company_id) if membership else None

    def get_company_name(self, obj):
        membership = get_user_membership(obj)
        return membership.company.name if membership else None


class CandidateRegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    full_name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    role_code = serializers.CharField(required=False, default=RoleChoices.CANDIDATE)
    consent_data_processing = serializers.BooleanField(default=True)

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_role_code(self, value):
        # Never allow self-assigning privileged company/admin roles via member registration
        if value in MEMBER_ROLES:
            return value
        return RoleChoices.CANDIDATE


class GoogleOAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField()
    role_code = serializers.ChoiceField(
        choices=[(r.value, r.label) for r in MEMBER_ROLES],
        default=RoleChoices.PROFESSIONAL,
        required=False,
    )


class CompanyRegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    full_name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    company_name = serializers.CharField(max_length=200)
    industry = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    company_size = serializers.CharField(max_length=20, required=False, default="11-50")
    location = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    website = serializers.URLField(required=False, allow_blank=True, default="")

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class VerifyEmailSerializer(serializers.Serializer):
    token = serializers.UUIDField()


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    new_password = serializers.CharField(min_length=8, write_only=True)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(min_length=8, write_only=True)


class UserSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSession
        fields = ["id", "ip_address", "user_agent", "is_active", "expires_at", "revoked_at", "created_at"]


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "full_name", "phone", "role_code", "is_active", "is_verified"]
        read_only_fields = ["id", "email"]

    def validate_role_code(self, value):
        if value not in RoleChoices.values:
            raise serializers.ValidationError("Invalid role.")
        return value


class SystemConfigurationSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemConfiguration
        fields = [
            "id",
            "allow_company_registration",
            "allow_candidate_registration",
            "ocr_enabled",
            "max_resume_size_mb",
            "default_retention_days",
            "maintenance_mode",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]


class AccountDeletionRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = AccountDeletionRequest
        fields = ["id", "reason", "status", "scheduled_for", "processed_at", "created_at"]
        read_only_fields = ["id", "status", "scheduled_for", "processed_at", "created_at"]
