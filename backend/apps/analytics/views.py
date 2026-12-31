from django.http import HttpResponse
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import IsHiringTeamMember, get_user_company
from apps.analytics.exporters import export_analytics_csv, export_analytics_pdf, export_analytics_xlsx
from apps.analytics.services import build_recruitment_analytics


class DashboardAnalyticsView(APIView):
    permission_classes = [IsHiringTeamMember]

    def get(self, request):
        company = None if request.user.is_super_admin() else get_user_company(request.user)
        data = build_recruitment_analytics(
            user=request.user,
            company=company,
            filters=request.query_params,
        )
        return Response(data)


class AnalyticsExportView(APIView):
    permission_classes = [IsHiringTeamMember]

    def get(self, request):
        fmt = (request.query_params.get("export_format") or "csv").lower()
        company = None if request.user.is_super_admin() else get_user_company(request.user)
        data = build_recruitment_analytics(
            user=request.user,
            company=company,
            filters=request.query_params,
        )
        if fmt == "xlsx":
            payload = export_analytics_xlsx(data)
            resp = HttpResponse(
                payload,
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            resp["Content-Disposition"] = 'attachment; filename="recruitment-report.xlsx"'
            return resp
        if fmt == "pdf":
            payload = export_analytics_pdf(data)
            resp = HttpResponse(payload, content_type="application/pdf")
            resp["Content-Disposition"] = 'attachment; filename="recruitment-report.pdf"'
            return resp
        payload = export_analytics_csv(data)
        resp = HttpResponse(payload, content_type="text/csv")
        resp["Content-Disposition"] = 'attachment; filename="recruitment-report.csv"'
        return resp
