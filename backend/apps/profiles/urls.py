from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.profiles.views import (
    CareerReadinessView,
    PassportCertificationViewSet,
    PassportEducationViewSet,
    PassportExperienceViewSet,
    PassportProjectViewSet,
    ProfileBrandingView,
    ProfileCoverStudioView,
    ProfilePhotoStudioView,
    ProfilePrivacyView,
    ProfileSelfPassportView,
    ProfileViewsHistoryView,
    PublicMemberCoverView,
    PublicMemberPassportView,
    PublicMemberPhotoView,
)

router = DefaultRouter()
router.register("me/educations", PassportEducationViewSet, basename="passport-education")
router.register("me/experiences", PassportExperienceViewSet, basename="passport-experience")
router.register("me/certifications", PassportCertificationViewSet, basename="passport-certification")
router.register("me/projects", PassportProjectViewSet, basename="passport-project")

urlpatterns = [
    path("readiness/", CareerReadinessView.as_view(), name="profile-readiness"),
    path("privacy/", ProfilePrivacyView.as_view(), name="profile-privacy"),
    path("views/", ProfileViewsHistoryView.as_view(), name="profile-views"),
    path("me/branding/", ProfileBrandingView.as_view(), name="profile-branding"),
    path("me/passport/", ProfileSelfPassportView.as_view(), name="profile-self-passport"),
    path("me/photo/", ProfilePhotoStudioView.as_view(), name="profile-photo"),
    path("me/cover/", ProfileCoverStudioView.as_view(), name="profile-cover"),
    path("u/<uuid:user_id>/", PublicMemberPassportView.as_view(), name="member-passport"),
    path("u/<uuid:user_id>/photo/", PublicMemberPhotoView.as_view(), name="member-photo"),
    path("u/<uuid:user_id>/cover/", PublicMemberCoverView.as_view(), name="member-cover"),
    path("", include(router.urls)),
]
