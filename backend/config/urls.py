from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

from apps.common.views import HealthCheckView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", HealthCheckView.as_view(), name="health-check"),
    # OpenAPI / Swagger Documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # API v1
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/profiles/", include("apps.profiles.urls")),
    path("api/v1/networking/", include("apps.networking.urls")),
    path("api/v1/social/", include("apps.social.urls")),
    path("api/v1/communities/", include("apps.communities.urls")),
    path("api/v1/messaging/", include("apps.messaging.urls")),
    path("api/v1/companies/", include("apps.companies.urls")),
    path("api/v1/jobs/", include("apps.jobs.urls")),
    path("api/v1/candidates/", include("apps.candidates.urls")),
    path("api/v1/resumes/", include("apps.resumes.urls")),
    path("api/v1/matching/", include("apps.ai_matching.urls")),
    path("api/v1/smartmatch/", include("apps.smartmatch.urls")),
    path("api/v1/recruiter/smartmatch/", include("apps.smartmatch.recruiter_urls")),
    path("api/v1/career-ai/", include("apps.career_ai.urls")),
    path("api/v1/applications/", include("apps.applications.urls")),
    path("api/v1/interviews/", include("apps.interviews.urls")),
    path("api/v1/offers/", include("apps.offers.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
    path("api/v1/moderation/", include("apps.moderation.urls")),
    path("api/v1/audit/", include("apps.audit.urls")),
]
