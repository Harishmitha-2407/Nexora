from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.smartmatch.views import (
    CandidateJobPreferenceView,
    SmartMatchAlertViewSet,
    SmartMatchHistoryView,
    SmartMatchJobActionView,
    SmartMatchJobDetailView,
    SmartMatchJobListView,
    SmartMatchRecommendedCompaniesView,
    SmartMatchRefreshCandidateView,
    SmartMatchSkillGapSummaryView,
)

router = DefaultRouter()
router.register("alerts", SmartMatchAlertViewSet, basename="smartmatch-alerts")

urlpatterns = [
    path("jobs/", SmartMatchJobListView.as_view(), name="smartmatch-jobs"),
    path("jobs/refresh/", SmartMatchRefreshCandidateView.as_view(), name="smartmatch-jobs-refresh"),
    path("jobs/<uuid:pk>/", SmartMatchJobDetailView.as_view(), name="smartmatch-job-detail"),
    path("jobs/<uuid:pk>/<str:action_name>/", SmartMatchJobActionView.as_view(), name="smartmatch-job-action"),
    path("companies/", SmartMatchRecommendedCompaniesView.as_view(), name="smartmatch-companies"),
    path("skill-gaps/", SmartMatchSkillGapSummaryView.as_view(), name="smartmatch-skill-gaps"),
    path("history/", SmartMatchHistoryView.as_view(), name="smartmatch-history"),
    path("preferences/", CandidateJobPreferenceView.as_view(), name="smartmatch-preferences"),
    path("", include(router.urls)),
]
