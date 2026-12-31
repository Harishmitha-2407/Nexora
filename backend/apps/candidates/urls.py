from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.candidates.views import (
    CandidateCertificationViewSet,
    CandidateConsentView,
    CandidateCoverView,
    CandidateEducationViewSet,
    CandidateExperienceViewSet,
    CandidatePhotoView,
    CandidateProfilePdfView,
    CandidateProjectViewSet,
    CandidateSelfProfileView,
    RecruiterCandidateViewSet,
    SavedSearchViewSet,
    TalentPoolViewSet,
)

router = DefaultRouter()
router.register("me/education", CandidateEducationViewSet, basename="candidate-education")
router.register("me/experience", CandidateExperienceViewSet, basename="candidate-experience")
router.register("me/certifications", CandidateCertificationViewSet, basename="candidate-certifications")
router.register("me/projects", CandidateProjectViewSet, basename="candidate-projects")
router.register("saved-searches", SavedSearchViewSet, basename="saved-search")
router.register("talent-pools", TalentPoolViewSet, basename="talent-pool")
router.register("", RecruiterCandidateViewSet, basename="recruiter-candidate")

urlpatterns = [
    path("me/", CandidateSelfProfileView.as_view(), name="candidate-me"),
    path("me/photo/", CandidatePhotoView.as_view(), name="candidate-photo"),
    path("me/cover/", CandidateCoverView.as_view(), name="candidate-cover"),
    path("me/summary-pdf/", CandidateProfilePdfView.as_view(), name="candidate-summary-pdf"),
    path("me/consent/", CandidateConsentView.as_view(), name="candidate-consent"),
    path("", include(router.urls)),
]
