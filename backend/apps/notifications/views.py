import uuid
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCompanyAdmin, IsRecruiterOrAbove, get_user_company
from apps.notifications.models import (
    EmailDeliveryLog,
    EmailTemplate,
    Notification,
    NotificationDelivery,
    NotificationPreference,
)
from apps.notifications.serializers import (
    EmailDeliveryLogSerializer,
    EmailTemplateSerializer,
    NotificationDeliverySerializer,
    NotificationPreferenceSerializer,
    NotificationSerializer,
)
from apps.notifications.services import dispatch_notification_event


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["category", "is_read"]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    def list(self, request, *args, **kwargs):
        try:
            from apps.career_ai.streak_service import check_and_notify_missed_brain_game_day

            check_and_notify_missed_brain_game_day(request.user)
        except Exception:
            pass
        return super().list(request, *args, **kwargs)

    @action(detail=True, methods=["post", "patch"])
    def read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.read_at = timezone.now()
        notif.save(update_fields=["is_read", "read_at", "updated_at"])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        updated = Notification.objects.filter(user=request.user, is_read=False).update(
            is_read=True, read_at=timezone.now()
        )
        return Response({"marked_read": updated})


class NotificationPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        pref, _ = NotificationPreference.objects.get_or_create(user=request.user)
        return Response(NotificationPreferenceSerializer(pref).data)

    def patch(self, request):
        pref, _ = NotificationPreference.objects.get_or_create(user=request.user)
        serializer = NotificationPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class EmailTemplateViewSet(viewsets.ModelViewSet):
    serializer_class = EmailTemplateSerializer
    permission_classes = [IsCompanyAdmin]

    def get_queryset(self):
        if self.request.user.is_super_admin():
            return EmailTemplate.objects.all()
        company = get_user_company(self.request.user)
        if not company:
            return EmailTemplate.objects.none()
        return EmailTemplate.objects.filter(company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        serializer.save(company=company)


class EmailDeliveryLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = EmailDeliveryLogSerializer
    permission_classes = [IsRecruiterOrAbove]
    filterset_fields = ["status", "template_key"]

    def get_queryset(self):
        if self.request.user.is_super_admin():
            return EmailDeliveryLog.objects.all()
        company = get_user_company(self.request.user)
        if not company:
            return EmailDeliveryLog.objects.none()
        return EmailDeliveryLog.objects.filter(company_id=company.id)


class NotificationDeliveryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationDeliverySerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["channel", "status"]

    def get_queryset(self):
        return NotificationDelivery.objects.select_related("event").filter(user=self.request.user)


class PhoneVerificationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        phone = (request.data.get("sms_phone_number") or "").strip()
        country = (request.data.get("sms_country_code") or "+91").strip()
        if len(phone) < 7:
            return Response({"sms_phone_number": ["Enter a valid phone number."]}, status=400)
        prefs, _ = NotificationPreference.objects.get_or_create(user=request.user)
        prefs.sms_country_code = country[:8]
        prefs.sms_phone_number = phone[:24]
        prefs.phone_verified = True
        prefs.save(update_fields=["sms_country_code", "sms_phone_number", "phone_verified", "updated_at"])
        return Response(NotificationPreferenceSerializer(prefs).data)


class TestNotificationDispatchView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        event_key = request.data.get("event_key", "SECURITY_ALERT")
        ev = dispatch_notification_event(
            user=request.user,
            event_key=event_key,
            category=Notification.CategoryChoices.SYSTEM,
            title="NEXORA Channel Verification Alert",
            message="Triggered multi-channel verification according to your enabled preferences.",
            idempotency_key=f"test:{request.user.id}:{uuid.uuid4()}",
            is_critical_security=(event_key == "SECURITY_ALERT"),
        )
        deliveries = NotificationDelivery.objects.filter(event=ev)
        return Response(NotificationDeliverySerializer(deliveries, many=True).data)
