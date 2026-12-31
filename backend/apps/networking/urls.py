from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.networking.views import (
    ConnectionSuggestionsView,
    ConnectionViewSet,
    FollowViewSet,
    SkillEndorsementView,
    UserBlockViewSet,
)

router = DefaultRouter()
router.register("connections", ConnectionViewSet, basename="connection")
router.register("follows", FollowViewSet, basename="follow")
router.register("blocks", UserBlockViewSet, basename="user-block")

urlpatterns = [
    path("suggestions/", ConnectionSuggestionsView.as_view(), name="connection-suggestions"),
    path("endorsements/", SkillEndorsementView.as_view(), name="skill-endorse"),
    path("", include(router.urls)),
]
