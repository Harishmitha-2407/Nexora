from django.conf import settings
from django.db import models
from apps.common.models import TimeStampedModel


class Conversation(TimeStampedModel):
    title = models.CharField(max_length=160, blank=True, default="")
    is_group = models.BooleanField(default=False)

    class Meta:
        ordering = ["-updated_at"]


class ConversationMember(TimeStampedModel):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="memberships"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="conversation_memberships"
    )
    last_read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["conversation", "user"], name="uniq_conversation_member")
        ]


class Message(TimeStampedModel):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_messages"
    )
    body = models.TextField(blank=True, default="")
    attachment_path = models.CharField(max_length=512, blank=True, default="")
    attachment_name = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["created_at"]


class MessageReceipt(TimeStampedModel):
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="receipts")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="message_receipts"
    )
    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["message", "user"], name="uniq_message_receipt")
        ]
