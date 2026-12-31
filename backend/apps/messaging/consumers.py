import json
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.utils import timezone
from apps.messaging.models import ConversationMember, Message, MessageReceipt


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.conversation_id = self.scope["url_route"]["kwargs"]["conversation_id"]
        self.user = self.scope.get("user")
        if not self.user or not self.user.is_authenticated:
            await self.close(code=4001)
            return

        is_member = await self._is_member(self.conversation_id, self.user.id)
        if not is_member:
            await self.close(code=4003)
            return

        self.room_group_name = f"chat_{self.conversation_id}"
        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "room_group_name"):
            await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data or "{}")
        event_type = data.get("type", "message")

        if event_type == "typing":
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    "type": "chat_typing",
                    "user_id": str(self.user.id),
                    "user_name": self.user.full_name,
                    "is_typing": bool(data.get("is_typing", True)),
                },
            )
            return

        if event_type == "read":
            await self._mark_read(self.conversation_id, self.user.id)
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    "type": "chat_read",
                    "user_id": str(self.user.id),
                    "read_at": timezone.now().isoformat(),
                },
            )
            return

        body = (data.get("body") or "").strip()
        if not body:
            return
        msg_payload = await self._save_message(self.conversation_id, self.user.id, body)
        await self.channel_layer.group_send(
            self.room_group_name,
            {"type": "chat_message", "message": msg_payload},
        )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({"type": "message", "message": event["message"]}))

    async def chat_typing(self, event):
        if str(self.user.id) != event["user_id"]:
            await self.send(text_data=json.dumps({"type": "typing", **event}))

    async def chat_read(self, event):
        await self.send(text_data=json.dumps({"type": "read", **event}))

    @database_sync_to_async
    def _is_member(self, conversation_id, user_id):
        return ConversationMember.objects.filter(
            conversation_id=conversation_id, user_id=user_id
        ).exists()

    @database_sync_to_async
    def _save_message(self, conversation_id, user_id, body):
        from apps.notifications.models import Notification
        from apps.notifications.services import create_in_app_notification

        msg = Message.objects.create(
            conversation_id=conversation_id, sender_id=user_id, body=body
        )
        msg.conversation.save(update_fields=["updated_at"])
        for m in ConversationMember.objects.filter(conversation_id=conversation_id).exclude(
            user_id=user_id
        ).select_related("user"):
            create_in_app_notification(
                user=m.user,
                category=Notification.CategoryChoices.SYSTEM,
                title=f"New message from {msg.sender.full_name}",
                message=body[:120],
                related_model="Conversation",
                related_id=str(conversation_id),
            )
        return {
            "id": str(msg.id),
            "conversation": str(msg.conversation_id),
            "sender": str(msg.sender_id),
            "sender_name": msg.sender.full_name,
            "body": msg.body,
            "attachment_name": "",
            "has_attachment": False,
            "read_by_count": 0,
            "created_at": msg.created_at.isoformat(),
        }

    @database_sync_to_async
    def _mark_read(self, conversation_id, user_id):
        ConversationMember.objects.filter(
            conversation_id=conversation_id, user_id=user_id
        ).update(last_read_at=timezone.now())
        unread = Message.objects.filter(conversation_id=conversation_id).exclude(sender_id=user_id)
        for m in unread:
            MessageReceipt.objects.get_or_create(message=m, user_id=user_id)


class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = self.scope.get("user")
        if not self.user or not self.user.is_authenticated:
            await self.close(code=4001)
            return
        self.group_name = f"notifications_{self.user.id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def notify_event(self, event):
        await self.send(text_data=json.dumps(event["payload"]))
