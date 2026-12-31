from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.social.views import PostViewSet

router = DefaultRouter()
router.register("posts", PostViewSet, basename="post")

urlpatterns = [
    path("", include(router.urls)),
]
