from django.urls import path
from apps.smartmatch.views import (
    RecruiterSmartMatchActionView,
    RecruiterSmartMatchCandidateDetailView,
    RecruiterSmartMatchCandidateListView,
    RecruiterSmartMatchJobRefreshView,
)

urlpatterns = [
    path("candidates/", RecruiterSmartMatchCandidateListView.as_view(), name="recruiter-smartmatch-candidates"),
    path(
        "jobs/<uuid:job_id>/candidates/",
        RecruiterSmartMatchCandidateListView.as_view(),
        name="recruiter-smartmatch-job-candidates",
    ),
    path(
        "jobs/<uuid:job_id>/refresh/",
        RecruiterSmartMatchJobRefreshView.as_view(),
        name="recruiter-smartmatch-job-refresh",
    ),
    path(
        "candidates/<uuid:pk>/",
        RecruiterSmartMatchCandidateDetailView.as_view(),
        name="recruiter-smartmatch-candidate-detail",
    ),
    path(
        "candidates/<uuid:pk>/<str:action_name>/",
        RecruiterSmartMatchActionView.as_view(),
        name="recruiter-smartmatch-candidate-action",
    ),
]
