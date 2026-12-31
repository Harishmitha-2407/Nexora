from django.db import transaction
from rest_framework import serializers
from apps.ai_matching.engine.taxonomy import normalize_skill_name
from apps.candidates.models import (
    CandidateNote,
    CandidateProfile,
    CandidateSkill,
    CandidateTag,
    Certification,
    ConsentRecord,
    Education,
    Experience,
    Project,
    SavedSearch,
    TalentPool,
    TalentPoolMember,
)


class CandidateSkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateSkill
        fields = ["id", "name", "canonical_name", "category", "proficiency_level", "years_of_experience", "display_order"]
        read_only_fields = ["id", "canonical_name"]


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        fields = [
            "id",
            "institution",
            "degree",
            "field_of_study",
            "department",
            "specialization",
            "start_date",
            "end_date",
            "grade",
            "description",
            "academic_achievements",
        ]
        read_only_fields = ["id"]


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = [
            "id",
            "company_name",
            "job_title",
            "employment_type",
            "location",
            "start_date",
            "end_date",
            "is_current",
            "description",
            "responsibilities",
            "achievements",
            "technologies_used",
            "display_order",
        ]
        read_only_fields = ["id"]


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certification
        fields = [
            "id",
            "name",
            "issuing_organization",
            "issue_date",
            "expiry_date",
            "credential_url",
            "achievement_description",
        ]
        read_only_fields = ["id"]


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = [
            "id",
            "title",
            "description",
            "technologies",
            "role_and_contribution",
            "start_date",
            "completion_date",
            "is_team_project",
            "project_url",
            "github_url",
            "live_demo_url",
            "screenshots",
            "contribution_details",
        ]
        read_only_fields = ["id"]


class TalentPoolMemberSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_headline = serializers.CharField(source="candidate.headline", read_only=True)

    class Meta:
        model = TalentPoolMember
        fields = ["id", "pool", "candidate", "candidate_name", "candidate_headline", "notes", "created_at"]
        read_only_fields = ["id", "pool", "created_at"]


class TalentPoolSerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(source="members.count", read_only=True)

    class Meta:
        model = TalentPool
        fields = ["id", "name", "description", "member_count", "created_at"]
        read_only_fields = ["id", "created_at"]


class CandidateTagSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateTag
        fields = ["id", "name", "created_at"]
        read_only_fields = ["id", "created_at"]


class CandidateNoteSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="")

    class Meta:
        model = CandidateNote
        fields = ["id", "author", "author_name", "application_id", "content", "is_private", "created_at"]
        read_only_fields = ["id", "author", "author_name", "created_at"]


class ConsentRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConsentRecord
        fields = ["id", "consent_type", "granted", "updated_at"]
        read_only_fields = ["id", "updated_at"]


class SavedSearchSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedSearch
        fields = ["id", "name", "query_params", "is_semantic", "created_at"]
        read_only_fields = ["id", "created_at"]


class CandidateProfileSerializer(serializers.ModelSerializer):
    skills = CandidateSkillSerializer(many=True, read_only=True)
    skill_names = serializers.ListField(
        child=serializers.CharField(max_length=120), write_only=True, required=False
    )
    skill_items = serializers.ListField(
        child=serializers.DictField(), write_only=True, required=False
    )
    education_entries = EducationSerializer(many=True, read_only=True)
    experience_entries = ExperienceSerializer(many=True, read_only=True)
    certifications = CertificationSerializer(many=True, read_only=True)
    projects = ProjectSerializer(many=True, read_only=True)
    profile_completeness = serializers.SerializerMethodField()
    missing_sections = serializers.SerializerMethodField()
    has_photo = serializers.SerializerMethodField()
    has_cover = serializers.SerializerMethodField()

    class Meta:
        model = CandidateProfile
        fields = [
            "id",
            "user",
            "full_name",
            "username",
            "email",
            "phone",
            "location",
            "country",
            "city",
            "headline",
            "current_position",
            "summary",
            "career_objective",
            "total_experience_years",
            "has_photo",
            "has_cover",
            "website_url",
            "portfolio_url",
            "linkedin_url",
            "github_url",
            "preferred_locations",
            "preferred_employment_type",
            "preferred_work_mode",
            "open_to_work",
            "is_fresher",
            "profile_frame",
            "profile_tagline",
            "is_profile_published",
            "career_goal",
            "technical_interests",
            "areas_of_expertise",
            "languages",
            "achievements",
            "volunteer_experience",
            "publications",
            "awards",
            "courses",
            "professional_memberships",
            "personal_interests",
            "notice_period_days",
            "expected_salary",
            "salary_currency",
            "skills",
            "skill_names",
            "skill_items",
            "education_entries",
            "experience_entries",
            "certifications",
            "projects",
            "profile_completeness",
            "missing_sections",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "email", "created_at", "updated_at"]

    def get_profile_completeness(self, obj) -> int:
        return obj.compute_completeness()

    def get_missing_sections(self, obj) -> list[str]:
        return obj.missing_profile_sections()

    def get_has_photo(self, obj) -> bool:
        return bool(obj.photo_path)

    def get_has_cover(self, obj) -> bool:
        return bool(obj.cover_image_path)

    @transaction.atomic
    def update(self, instance, validated_data):
        skill_names = validated_data.pop("skill_names", None)
        skill_items = validated_data.pop("skill_items", None)
        if (
            any(k in validated_data for k in ("summary", "career_objective", "headline", "total_experience_years"))
            or skill_names is not None
            or skill_items is not None
        ):
            validated_data["embedding_vector"] = None
        profile = super().update(instance, validated_data)
        if skill_items is not None:
            profile.skills.all().delete()
            seen = set()
            for idx, item in enumerate(skill_items):
                name = str(item.get("name", "")).strip()
                if not name:
                    continue
                canonical = normalize_skill_name(name)
                if canonical.lower() not in seen:
                    seen.add(canonical.lower())
                    CandidateSkill.objects.create(
                        candidate=profile,
                        name=name,
                        canonical_name=canonical,
                        category=str(item.get("category", "TECHNICAL"))[:40],
                        proficiency_level=str(item.get("proficiency_level", "INTERMEDIATE"))[:30],
                        years_of_experience=item.get("years_of_experience") or None,
                        display_order=idx,
                    )
        elif skill_names is not None:
            profile.skills.all().delete()
            seen = set()
            for idx, raw in enumerate(skill_names):
                name = raw.strip()
                if not name:
                    continue
                canonical = normalize_skill_name(name)
                if canonical.lower() not in seen:
                    seen.add(canonical.lower())
                    CandidateSkill.objects.create(
                        candidate=profile, name=name, canonical_name=canonical, display_order=idx
                    )
        if "full_name" in validated_data or "phone" in validated_data:
            profile.user.full_name = profile.full_name
            profile.user.phone = profile.phone
            profile.user.save(update_fields=["full_name", "phone", "updated_at"])
        return profile


class RecruiterCandidateSummarySerializer(CandidateProfileSerializer):
    """Candidate view scoped for recruiters with company-isolated tags."""

    company_tags = serializers.SerializerMethodField()
    applications_count = serializers.IntegerField(source="applications.count", read_only=True)

    class Meta(CandidateProfileSerializer.Meta):
        fields = CandidateProfileSerializer.Meta.fields + ["company_tags", "applications_count"]

    def get_company_tags(self, obj):
        company = self.context.get("company")
        if not company:
            return []
        tags = obj.tags.filter(company=company)
        return CandidateTagSerializer(tags, many=True).data


class InterviewerCandidateLimitedSerializer(serializers.ModelSerializer):
    """Minimal authorized candidate view for interviewers (hides salary, notes, private details)."""

    skills = CandidateSkillSerializer(many=True, read_only=True)
    experience_entries = ExperienceSerializer(many=True, read_only=True)
    education_entries = EducationSerializer(many=True, read_only=True)

    class Meta:
        model = CandidateProfile
        fields = [
            "id",
            "full_name",
            "location",
            "headline",
            "summary",
            "total_experience_years",
            "portfolio_url",
            "linkedin_url",
            "github_url",
            "skills",
            "experience_entries",
            "education_entries",
        ]
