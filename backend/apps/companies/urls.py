from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.companies.views import (
    CompanyLogoView,
    CompanyMembershipViewSet,
    CurrentCompanySettingsView,
    CurrentCompanyView,
    DepartmentViewSet,
    PlatformCompanyViewSet,
    PublicCompanyDiscoveryViewSet,
    TeamViewSet,
)

router = DefaultRouter()
router.register("discover", PublicCompanyDiscoveryViewSet, basename="company-discover")
router.register("departments", DepartmentViewSet, basename="department")
router.register("teams", TeamViewSet, basename="team")
router.register("members", CompanyMembershipViewSet, basename="company-member")
router.register("platform", PlatformCompanyViewSet, basename="platform-company")

urlpatterns = [
    path("current/", CurrentCompanyView.as_view(), name="current-company"),
    path("current/logo/", CompanyLogoView.as_view(), name="current-company-logo"),
    path("<uuid:company_id>/logo/", CompanyLogoView.as_view(), name="company-logo-by-id"),
    path("current/settings/", CurrentCompanySettingsView.as_view(), name="current-company-settings"),
    path("", include(router.urls)),
]
