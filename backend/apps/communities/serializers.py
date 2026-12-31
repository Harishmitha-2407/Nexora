from rest_framework import serializers
from apps.accounts.permissions import get_user_company_id
from apps.communities.models import CareerEvent, EventRegistration, Group, GroupMember, GroupPost


class GroupSerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(source="members.count", read_only=True)
    is_member = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "category",
            "is_private",
            "created_by",
            "member_count",
            "is_member",
            "created_at",
        ]
        read_only_fields = ["id", "slug", "created_by", "created_at"]

    def get_is_member(self, obj) -> bool:
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return False
        return obj.members.filter(user=req.user).exists()


class GroupPostSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)

    class Meta:
        model = GroupPost
        fields = ["id", "group", "author", "author_name", "title", "content", "created_at"]
        read_only_fields = ["id", "group", "author", "created_at"]


class CareerEventSerializer(serializers.ModelSerializer):
    host_name = serializers.CharField(source="host.full_name", read_only=True)
    company_name = serializers.CharField(source="company.name", read_only=True, default="")
    attendee_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = CareerEvent
        fields = [
            "id",
            "title",
            "description",
            "event_type",
            "host",
            "host_name",
            "company",
            "company_name",
            "starts_at",
            "ends_at",
            "meeting_link",
            "location",
            "max_attendees",
            "attendee_count",
            "is_registered",
            "can_manage",
            "created_at",
        ]
        read_only_fields = ["id", "host", "company", "created_at"]

    def validate(self, attrs):
        starts_at = attrs.get("starts_at") or getattr(self.instance, "starts_at", None)
        ends_at = attrs.get("ends_at") or getattr(self.instance, "ends_at", None)
        if starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError({"ends_at": "Event end time must be after start time."})
        return attrs

    def get_attendee_count(self, obj) -> int:
        return obj.registrations.filter(
            status__in=[EventRegistration.StatusChoices.REGISTERED, EventRegistration.StatusChoices.ATTENDED]
        ).count()

    def get_is_registered(self, obj) -> bool:
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return False
        return obj.registrations.filter(
            user=req.user,
            status__in=[EventRegistration.StatusChoices.REGISTERED, EventRegistration.StatusChoices.ATTENDED],
        ).exists()

    def get_can_manage(self, obj) -> bool:
        req = self.context.get("request")
        if not req or not req.user.is_authenticated:
            return False
        user = req.user
        if user.is_super_admin():
            return True
        if user.role_code not in {"COMPANY_ADMIN", "RECRUITER"}:
            return False
        if obj.host_id == user.id:
            return True
        user_company_id = get_user_company_id(user)
        return bool(user_company_id and obj.company_id == user_company_id)
