from pathlib import Path
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import User
from apps.common.storage import get_private_file_path, save_private_file
from apps.messaging.models import Conversation, ConversationMember, Message, MessageReceipt
from apps.messaging.serializers import ConversationSerializer, MessageSerializer
from apps.networking.models import Connection, UserBlock
from apps.notifications.models import Notification
from apps.notifications.services import create_in_app_notification

MAX_CHAT_ATTACHMENT_BYTES = 10 * 1024 * 1024  # 10 MB


class ConversationViewSet(viewsets.ModelViewSet):
    serializer_class = ConversationSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return (
            Conversation.objects.prefetch_related("memberships__user", "messages__sender")
            .filter(memberships__user=self.request.user)
            .distinct()
        )

    @action(detail=False, methods=["get"])
    def contacts(self, request):
        """Return available non-blocked platform users to start a direct conversation with."""
        q = (request.query_params.get("q") or "").strip()
        blocked_ids = set()
        for b_id, bl_id in UserBlock.objects.filter(
            Q(blocker=request.user) | Q(blocked=request.user)
        ).values_list("blocked_id", "blocker_id"):
            blocked_ids.add(b_id)
            blocked_ids.add(bl_id)
        blocked_ids.add(request.user.id)

        connected_ids = set()
        for req_id, rec_id in Connection.objects.filter(
            status=Connection.StatusChoices.ACCEPTED
        ).filter(Q(requester=request.user) | Q(receiver=request.user)).values_list("requester_id", "receiver_id"):
            connected_ids.add(rec_id if req_id == request.user.id else req_id)

        users_qs = User.objects.filter(is_active=True).exclude(id__in=blocked_ids)
        if q:
            users_qs = users_qs.filter(Q(full_name__icontains=q) | Q(role_code__icontains=q))
        users = list(users_qs.order_by("full_name")[:40])
        users.sort(key=lambda u: (0 if u.id in connected_ids else 1, (u.full_name or "").lower()))

        return Response(
            [
                {
                    "id": str(u.id),
                    "full_name": u.full_name,
                    "role_code": u.role_code,
                    "is_connected": u.id in connected_ids,
                }
                for u in users[:25]
            ]
        )

    def create(self, request, *args, **kwargs):
        recipient_id = request.data.get("recipient_id")
        target = User.objects.filter(id=recipient_id, is_active=True).first()
        if not target or target.id == request.user.id:
            return Response({"recipient_id": ["Valid recipient user is required."]}, status=400)
        if UserBlock.objects.filter(
            Q(blocker=target, blocked=request.user) | Q(blocker=request.user, blocked=target)
        ).exists():
            return Response({"detail": "Messaging blocked between these users."}, status=403)

        # Find existing 1-to-1 conversation
        existing = (
            Conversation.objects.filter(is_group=False, memberships__user=request.user)
            .filter(memberships__user=target)
            .distinct()
            .first()
        )
        if existing:
            return Response(ConversationSerializer(existing, context={"request": request}).data)

        conv = Conversation.objects.create(is_group=False)
        ConversationMember.objects.create(conversation=conv, user=request.user)
        ConversationMember.objects.create(conversation=conv, user=target)
        return Response(
            ConversationSerializer(conv, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get", "post"], parser_classes=[JSONParser, MultiPartParser, FormParser])
    def messages(self, request, pk=None):
        conv = self.get_object()
        if request.method == "GET":
            msgs = conv.messages.select_related("sender").prefetch_related("receipts").all()
            return Response(MessageSerializer(msgs, many=True).data)

        # Check block status before allowing send
        peer_ids = list(
            conv.memberships.exclude(user=request.user).values_list("user_id", flat=True)
        )
        if peer_ids and UserBlock.objects.filter(
            Q(blocker=request.user, blocked_id__in=peer_ids)
            | Q(blocked=request.user, blocker_id__in=peer_ids)
        ).exists():
            return Response({"detail": "Messaging is blocked between participants."}, status=403)

        body = (request.data.get("body") or "").strip()
        attachment = request.FILES.get("attachment")
        if not body and not attachment:
            return Response({"detail": "Message body or attachment is required."}, status=400)

        rel_path = ""
        orig_name = ""
        if attachment:
            if attachment.size > MAX_CHAT_ATTACHMENT_BYTES:
                return Response({"detail": "Attachment exceeds 10 MB limit."}, status=400)
            ext = Path(attachment.name).suffix.lower() or ".bin"
            rel_path = save_private_file(attachment, f"chat_attachments/{conv.id}", ext)
            orig_name = Path(attachment.name).name[:255]

        msg = Message.objects.create(
            conversation=conv,
            sender=request.user,
            body=body,
            attachment_path=rel_path,
            attachment_name=orig_name,
        )
        conv.save(update_fields=["updated_at"])

        for m in conv.memberships.exclude(user=request.user).select_related("user"):
            create_in_app_notification(
                user=m.user,
                category=Notification.CategoryChoices.SYSTEM,
                title=f"New message from {request.user.full_name}",
                message=body[:120] or f"Sent attachment: {orig_name}",
                related_model="Conversation",
                related_id=str(conv.id),
            )

        payload = MessageSerializer(msg).data
        try:
            channel_layer = get_channel_layer()
            if channel_layer:
                ws_message = {
                    "id": str(msg.id),
                    "conversation": str(msg.conversation_id),
                    "sender": str(msg.sender_id),
                    "sender_name": msg.sender.full_name,
                    "body": msg.body,
                    "attachment_name": msg.attachment_name,
                    "has_attachment": bool(msg.attachment_path),
                    "read_by_count": 0,
                    "created_at": msg.created_at.isoformat(),
                }
                async_to_sync(channel_layer.group_send)(
                    f"chat_{conv.id}",
                    {"type": "chat_message", "message": ws_message},
                )
        except Exception:
            pass

        return Response(payload, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        conv = self.get_object()
        ConversationMember.objects.filter(conversation=conv, user=request.user).update(
            last_read_at=timezone.now()
        )
        for m in conv.messages.exclude(sender=request.user):
            MessageReceipt.objects.get_or_create(message=m, user=request.user)
        return Response({"read": True})

    @action(detail=True, methods=["get"], url_path="attachments/(?P<message_id>[^/.]+)")
    def download_attachment(self, request, pk=None, message_id=None):
        conv = self.get_object()
        msg = conv.messages.filter(id=message_id).first()
        if not msg or not msg.attachment_path:
            raise Http404("Attachment not found.")
        path = get_private_file_path(msg.attachment_path)
        if not path.exists():
            raise Http404("Attachment missing.")
        resp = FileResponse(open(path, "rb"))
        resp["Content-Disposition"] = f'attachment; filename="{msg.attachment_name}"'
        return resp
