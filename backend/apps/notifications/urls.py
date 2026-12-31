from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.notifications.views import (
    EmailDeliveryLogViewSet,
    EmailTemplateViewSet,
    NotificationDeliveryViewSet,
    NotificationPreferenceView,
    NotificationViewSet,
    PhoneVerificationView,
    TestNotificationDispatchView,
)

router = DefaultRouter()
router.register("email-templates", EmailTemplateViewSet, basename="email-template")
router.register("email-logs", EmailDeliveryLogViewSet, basename="email-log")
router.register("deliveries", NotificationDeliveryViewSet, basename="notification-delivery")
router.register("", NotificationViewSet, basename="notification")

urlpatterns = [
    path("preferences/", NotificationPreferenceView.as_view(), name="notification-preferences"),
    path("verify-phone/", PhoneVerificationView.as_view(), name="verify-phone"),
    path("test-dispatch/", TestNotificationDispatchView.as_view(), name="test-dispatch"),
    path("", include(router.urls)),
]
