from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.career_ai.views import (
    BrainGameAttemptView,
    CareerAssistantSessionCreateView,
    CareerAssistantSessionDetailView,
    CareerAssistantView,
    CareerChallengeViewSet,
    CareerRoadmapViewSet,
    MockInterviewViewSet,
    SkillGapDetailView,
    SkillGapView,
)

router = DefaultRouter()
router.register("roadmaps", CareerRoadmapViewSet, basename="career-roadmap")
router.register("mock-interviews", MockInterviewViewSet, basename="mock-interview")
router.register("challenges", CareerChallengeViewSet, basename="career-challenge")

urlpatterns = [
    path("assistant/", CareerAssistantView.as_view(), name="career-assistant"),
    path("assistant/sessions/", CareerAssistantSessionCreateView.as_view(), name="career-assistant-sessions"),
    path("assistant/<uuid:conv_id>/", CareerAssistantSessionDetailView.as_view(), name="career-assistant-detail"),
    path("skill-gap/", SkillGapView.as_view(), name="skill-gap"),
    path("skill-gap/<uuid:gap_id>/", SkillGapDetailView.as_view(), name="skill-gap-detail"),
    path("brain-games/", BrainGameAttemptView.as_view(), name="brain-games"),
    path("", include(router.urls)),
]
