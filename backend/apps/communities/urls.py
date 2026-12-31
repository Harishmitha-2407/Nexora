from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.communities.views import CareerEventViewSet, GroupViewSet

router = DefaultRouter()
router.register("groups", GroupViewSet, basename="community-group")
router.register("events", CareerEventViewSet, basename="career-event")

urlpatterns = [
    path("", include(router.urls)),
]
