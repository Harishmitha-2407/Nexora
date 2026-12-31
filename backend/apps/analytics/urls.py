from django.urls import path
from apps.analytics.views import AnalyticsExportView, DashboardAnalyticsView

urlpatterns = [
    path("dashboard/", DashboardAnalyticsView.as_view(), name="analytics-dashboard"),
    path("reports/", DashboardAnalyticsView.as_view(), name="analytics-reports"),
    path("export/", AnalyticsExportView.as_view(), name="analytics-export"),
]
