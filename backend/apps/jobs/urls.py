from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.jobs.views import JobAlertViewSet, JobReferralViewSet, JobViewSet, PublicJobViewSet, SavedJobViewSet

router = DefaultRouter()
router.register("public", PublicJobViewSet, basename="public-job")
router.register("saved", SavedJobViewSet, basename="saved-job")
router.register("alerts", JobAlertViewSet, basename="job-alert")
router.register("referrals", JobReferralViewSet, basename="job-referral")
router.register("", JobViewSet, basename="job")

urlpatterns = [
    path("", include(router.urls)),
]
