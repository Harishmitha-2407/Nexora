from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.moderation.views import ReportViewSet

router = DefaultRouter()
router.register("reports", ReportViewSet, basename="moderation-report")

urlpatterns = [
    path("", include(router.urls)),
]
