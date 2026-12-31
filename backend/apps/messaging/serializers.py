from rest_framework import serializers
from apps.messaging.models import Conversation, Message


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)
    has_attachment = serializers.SerializerMethodField()
    read_by_count = serializers.IntegerField(source="receipts.count", read_only=True)

    class Meta:
        model = Message
        fields = [
            "id",
            "conversation",
            "sender",
            "sender_name",
            "body",
            "attachment_name",
            "has_attachment",
            "read_by_count",
            "created_at",
        ]
        read_only_fields = ["id", "conversation", "sender", "attachment_name", "created_at"]

    def get_has_attachment(self, obj) -> bool:
        return bool(obj.attachment_path)


class ConversationSerializer(serializers.ModelSerializer):
    participants = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ["id", "title", "is_group", "participants", "last_message", "unread_count", "updated_at"]

    def get_participants(self, obj):
        return [
            {
                "id": str(m.user_id),
                "full_name": m.user.full_name,
                "role_code": m.user.role_code,
            }
            for m in obj.memberships.select_related("user").all()
        ]

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at").first()
        return MessageSerializer(msg).data if msg else None

    def get_unread_count(self, obj) -> int:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return 0
        return obj.messages.exclude(sender=user).exclude(receipts__user=user).count()
