from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.resumes.views import ResumeStudioViewSet, ResumeViewSet

router = DefaultRouter()
router.register("studio", ResumeStudioViewSet, basename="resume-studio")
router.register("", ResumeViewSet, basename="resume")

urlpatterns = [
    path("", include(router.urls)),
]
