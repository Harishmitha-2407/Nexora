from django.db.models import Avg, Count, Max, Min
from django.http import FileResponse, Http404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RoleChoices
from apps.accounts.permissions import (
    IsCompanyAdmin,
    IsHiringTeamMember,
    IsInterviewerOrAbove,
    IsSuperAdmin,
    get_user_company,
)
from apps.audit.services import log_audit_event
from apps.common.storage import delete_private_file, get_private_file_path, save_private_file
from apps.common.validators import validate_image_file
from apps.companies.models import Company, CompanyMembership, CompanyReview, CompanySettings, Department, Team
from apps.companies.serializers import (
    CompanyMembershipSerializer,
    CompanyReviewSerializer,
    CompanySerializer,
    CompanySettingsSerializer,
    DepartmentSerializer,
    InviteEmployeeSerializer,
    TeamSerializer,
)


class CurrentCompanyView(APIView):
    """Retrieve or update the authenticated user's company profile."""

    def get_permissions(self):
        if self.request.method in {"PATCH", "PUT"}:
            return [IsCompanyAdmin()]
        return [IsInterviewerOrAbove()]

    def get(self, request):
        company = get_user_company(request.user)
        if not company:
            return Response({"detail": "No active company associated with your account."}, status=404)
        return Response(CompanySerializer(company).data)

    def patch(self, request):
        company = get_user_company(request.user)
        if not company:
            return Response({"detail": "No active company associated with your account."}, status=404)
        prev = CompanySerializer(company).data
        serializer = CompanySerializer(company, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit_event(
            action="COMPANY_UPDATED",
            module="companies",
            record_id=company.id,
            user=request.user,
            company_id=company.id,
            previous_values=prev,
            new_values=serializer.data,
        )
        return Response(serializer.data)


class CompanyLogoView(APIView):
    parser_classes = [MultiPartParser, FormParser]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsCompanyAdmin()]
        return [IsAuthenticated()]

    def post(self, request):
        company = get_user_company(request.user)
        if not company:
            return Response({"detail": "No active company."}, status=404)
        logo = request.FILES.get("logo")
        ext = validate_image_file(logo)
        old_path = company.logo_path
        company.logo_path = save_private_file(logo, f"company_logos/{company.id}", ext)
        company.save(update_fields=["logo_path", "updated_at"])
        if old_path:
            delete_private_file(old_path)
        log_audit_event(
            action="COMPANY_LOGO_UPDATED",
            module="companies",
            record_id=company.id,
            user=request.user,
            company_id=company.id,
        )
        return Response({"has_logo": True})

    def get(self, request, company_id=None):
        company = (
            Company.objects.filter(id=company_id).first()
            if company_id
            else get_user_company(request.user)
        )
        if not company or not company.logo_path:
            raise Http404("Company logo not found.")
        path = get_private_file_path(company.logo_path)
        if not path.exists():
            raise Http404("Logo file missing.")
        return FileResponse(open(path, "rb"))


class CurrentCompanySettingsView(APIView):
    def get_permissions(self):
        if self.request.method in {"PATCH", "PUT"}:
            return [IsCompanyAdmin()]
        return [IsHiringTeamMember()]

    def get(self, request):
        company = get_user_company(request.user)
        if not company:
            return Response({"detail": "No active company."}, status=404)
        settings_obj, _ = CompanySettings.objects.get_or_create(company=company)
        return Response(CompanySettingsSerializer(settings_obj).data)

    def patch(self, request):
        company = get_user_company(request.user)
        if not company:
            return Response({"detail": "No active company."}, status=404)
        settings_obj, _ = CompanySettings.objects.get_or_create(company=company)
        prev = CompanySettingsSerializer(settings_obj).data
        serializer = CompanySettingsSerializer(settings_obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit_event(
            action="COMPANY_SETTINGS_UPDATED",
            module="companies",
            record_id=settings_obj.id,
            user=request.user,
            company_id=company.id,
            previous_values=prev,
            new_values=serializer.data,
        )
        return Response(serializer.data)


class DepartmentViewSet(viewsets.ModelViewSet):
    serializer_class = DepartmentSerializer
    search_fields = ["name", "description"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [IsInterviewerOrAbove()]
        return [IsCompanyAdmin()]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company:
            return Department.objects.none()
        return Department.objects.filter(company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        dept = serializer.save(company=company)
        log_audit_event(
            action="DEPARTMENT_CREATED",
            module="companies",
            record_id=dept.id,
            user=self.request.user,
            company_id=company.id,
            new_values={"name": dept.name},
        )


class TeamViewSet(viewsets.ModelViewSet):
    serializer_class = TeamSerializer
    search_fields = ["name", "description"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [IsInterviewerOrAbove()]
        return [IsCompanyAdmin()]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company:
            return Team.objects.none()
        return Team.objects.select_related("department", "lead").filter(company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        team = serializer.save(company=company)
        log_audit_event(
            action="TEAM_CREATED",
            module="companies",
            record_id=team.id,
            user=self.request.user,
            company_id=company.id,
            new_values={"name": team.name},
        )


class CompanyMembershipViewSet(viewsets.ModelViewSet):
    serializer_class = CompanyMembershipSerializer
    search_fields = ["user__email", "user__full_name", "job_title"]
    filterset_fields = ["role_code", "department", "team", "is_active"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [IsHiringTeamMember()]
        return [IsCompanyAdmin()]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company:
            return CompanyMembership.objects.none()
        return CompanyMembership.objects.select_related("user", "department", "team").filter(
            company=company
        )

    def create(self, request, *args, **kwargs):
        company = get_user_company(request.user)
        serializer = InviteEmployeeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        membership = serializer.create_employee(company)
        log_audit_event(
            action="EMPLOYEE_CREATED",
            module="companies",
            record_id=membership.id,
            user=request.user,
            company_id=company.id,
            new_values={"email": membership.user.email, "role_code": membership.role_code},
        )
        return Response(
            CompanyMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )

    def perform_update(self, serializer):
        instance = self.get_object()
        prev_role = instance.role_code
        prev_active = instance.is_active
        updated = serializer.save()
        # Keep User.role_code and active status synchronized with primary membership
        if updated.role_code != prev_role or updated.is_active != prev_active:
            updated.user.role_code = updated.role_code
            updated.user.is_active = updated.is_active
            updated.user.save(update_fields=["role_code", "is_active", "updated_at"])
        log_audit_event(
            action="EMPLOYEE_UPDATED",
            module="companies",
            record_id=updated.id,
            user=self.request.user,
            company_id=updated.company_id,
            previous_values={"role_code": prev_role, "is_active": prev_active},
            new_values={"role_code": updated.role_code, "is_active": updated.is_active},
        )


class PlatformCompanyViewSet(viewsets.ModelViewSet):
    """Super Admin management of all tenant companies."""

    serializer_class = CompanySerializer
    permission_classes = [IsSuperAdmin]
    queryset = Company.all_objects.select_related("settings").all()
    search_fields = ["name", "industry", "location"]
    filterset_fields = ["is_active", "is_deleted", "company_size"]

    @action(detail=True, methods=["post"])
    def toggle_active(self, request, pk=None):
        company = self.get_object()
        company.is_active = not company.is_active
        company.save(update_fields=["is_active", "updated_at"])
        log_audit_event(
            action="PLATFORM_COMPANY_STATUS_CHANGED",
            module="companies",
            record_id=company.id,
            user=request.user,
            company_id=company.id,
            new_values={"is_active": company.is_active},
        )
        return Response(CompanySerializer(company).data)


class PublicCompanyDiscoveryViewSet(viewsets.ReadOnlyModelViewSet):
    """Public/member Company Discovery directory with reviews and transparent salary insights."""

    serializer_class = CompanySerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    search_fields = ["name", "industry", "location", "description"]
    filterset_fields = ["industry", "company_size", "is_verified"]
    queryset = Company.objects.filter(is_active=True, is_deleted=False)

    @action(detail=True, methods=["get", "post"], permission_classes=[IsAuthenticated])
    def reviews(self, request, slug=None):
        company = self.get_object()
        if request.method == "GET":
            qs = company.reviews.select_related("author").filter(
                moderation_status=CompanyReview.ModerationStatusChoices.APPROVED
            )
            return Response(CompanyReviewSerializer(qs, many=True).data)
        ser = CompanyReviewSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        is_emp = CompanyMembership.objects.filter(user=request.user, company=company).exists()
        review, _ = CompanyReview.objects.update_or_create(
            company=company,
            author=request.user,
            defaults={**ser.validated_data, "is_verified_employee": is_emp},
        )
        return Response(CompanyReviewSerializer(review).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="salary-insights")
    def salary_insights(self, request, slug=None):
        company = self.get_object()
        from apps.jobs.models import Job

        jobs_with_sal = Job.objects.filter(
            company=company, status=Job.StatusChoices.PUBLISHED, salary_min__isnull=False
        )
        agg = jobs_with_sal.aggregate(
            sample_size=Count("id"),
            avg_min=Avg("salary_min"),
            avg_max=Avg("salary_max"),
            lowest=Min("salary_min"),
            highest=Max("salary_max"),
        )
        return Response(
            {
                "company": company.name,
                "sample_size": agg["sample_size"] or 0,
                "source": "Published Company Job Postings (only jobs with disclosed ranges)",
                "average_min_salary": round(float(agg["avg_min"]), 2) if agg["avg_min"] else None,
                "average_max_salary": round(float(agg["avg_max"]), 2) if agg["avg_max"] else None,
                "lowest_salary": round(float(agg["lowest"]), 2) if agg["lowest"] else None,
                "highest_salary": round(float(agg["highest"]), 2) if agg["highest"] else None,
                "disclaimer": (
                    "Aggregated strictly from stored job postings. Insufficient sample sizes (<3) should not be treated as market benchmarks."
                ),
            }
        )
