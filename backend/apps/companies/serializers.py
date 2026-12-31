from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.accounts.models import RoleChoices, User
from apps.companies.models import Company, CompanyMembership, CompanyReview, CompanySettings, Department, Team


class CompanySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySettings
        fields = [
            "id",
            "allow_reapplication",
            "reapplication_cooldown_days",
            "require_offer_approval",
            "data_retention_days",
            "enable_ocr_parsing",
            "ai_weight_required_skills",
            "ai_weight_preferred_skills",
            "ai_weight_semantic",
            "ai_weight_experience",
            "ai_weight_education",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate(self, attrs):
        instance = self.instance
        fields = [
            "ai_weight_required_skills",
            "ai_weight_preferred_skills",
            "ai_weight_semantic",
            "ai_weight_experience",
            "ai_weight_education",
        ]
        total = Decimal("0.00")
        for f in fields:
            val = attrs.get(f, getattr(instance, f, Decimal("0.00")) if instance else Decimal("0.00"))
            if val < Decimal("0.00") or val > Decimal("1.00"):
                raise serializers.ValidationError({f: "Weight must be between 0.00 and 1.00."})
            total += val
        if abs(total - Decimal("1.00")) > Decimal("0.01"):
            raise serializers.ValidationError(
                f"AI matching weights must sum to 1.00 (currently {total})."
            )
        return attrs


class CompanySerializer(serializers.ModelSerializer):
    has_logo = serializers.SerializerMethodField()
    settings = CompanySettingsSerializer(read_only=True)
    average_rating = serializers.SerializerMethodField()
    review_count = serializers.IntegerField(source="reviews.count", read_only=True)

    class Meta:
        model = Company
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "industry",
            "website",
            "company_size",
            "location",
            "culture",
            "benefits",
            "social_links",
            "is_verified",
            "has_logo",
            "is_active",
            "average_rating",
            "review_count",
            "settings",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "is_active", "is_verified", "created_at", "updated_at"]

    def get_has_logo(self, obj) -> bool:
        return bool(obj.logo_path)

    def get_average_rating(self, obj):
        approved = obj.reviews.filter(moderation_status=CompanyReview.ModerationStatusChoices.APPROVED)
        if not approved.exists():
            return None
        from django.db.models import Avg

        val = approved.aggregate(avg=Avg("rating"))["avg"]
        return round(float(val), 2) if val else None


class CompanyReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)

    class Meta:
        model = CompanyReview
        fields = [
            "id",
            "company",
            "author",
            "author_name",
            "rating",
            "title",
            "pros",
            "cons",
            "role_title",
            "is_verified_employee",
            "moderation_status",
            "created_at",
        ]
        read_only_fields = ["id", "company", "author", "is_verified_employee", "moderation_status", "created_at"]

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class DepartmentSerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(source="members.count", read_only=True)

    class Meta:
        model = Department
        fields = ["id", "company", "name", "description", "member_count", "created_at"]
        read_only_fields = ["id", "company", "created_at"]


class TeamSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    lead_name = serializers.CharField(source="lead.full_name", read_only=True, default="")
    member_count = serializers.IntegerField(source="members.count", read_only=True)

    class Meta:
        model = Team
        fields = [
            "id",
            "company",
            "department",
            "department_name",
            "name",
            "description",
            "lead",
            "lead_name",
            "member_count",
            "created_at",
        ]
        read_only_fields = ["id", "company", "created_at"]


class CompanyMembershipSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    team_name = serializers.CharField(source="team.name", read_only=True, default="")

    class Meta:
        model = CompanyMembership
        fields = [
            "id",
            "user",
            "email",
            "full_name",
            "phone",
            "company",
            "role_code",
            "department",
            "department_name",
            "team",
            "team_name",
            "job_title",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "user", "company", "created_at"]


class InviteEmployeeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    password = serializers.CharField(min_length=8, write_only=True)
    role_code = serializers.ChoiceField(choices=CompanyMembership.MemberRoleChoices.choices)
    department = serializers.UUIDField(required=False, allow_null=True)
    team = serializers.UUIDField(required=False, allow_null=True)
    job_title = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    @transaction.atomic
    def create_employee(self, company: Company) -> CompanyMembership:
        data = self.validated_data
        role_code = data["role_code"]
        if role_code not in {
            RoleChoices.COMPANY_ADMIN,
            RoleChoices.RECRUITER,
            RoleChoices.HIRING_MANAGER,
            RoleChoices.INTERVIEWER,
        }:
            raise serializers.ValidationError("Invalid company employee role.")

        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            phone=data.get("phone", ""),
            role_code=role_code,
            is_verified=True,
            is_active=True,
        )
        dept = None
        if data.get("department"):
            dept = Department.objects.filter(id=data["department"], company=company).first()
        team = None
        if data.get("team"):
            team = Team.objects.filter(id=data["team"], company=company).first()

        return CompanyMembership.objects.create(
            user=user,
            company=company,
            role_code=role_code,
            department=dept,
            team=team,
            job_title=data.get("job_title", ""),
            is_active=True,
        )
