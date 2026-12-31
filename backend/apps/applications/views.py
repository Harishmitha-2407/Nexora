from django.db import transaction
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import MEMBER_ROLES, RoleChoices, User
from apps.accounts.permissions import IsCandidate, IsHiringTeamMember, IsRecruiterOrAbove, get_user_company
from apps.applications.models import Application
from apps.applications.serializers import (
    ApplicationSerializer,
    ApplicationStatusHistorySerializer,
    BulkTransitionSerializer,
    SubmitApplicationSerializer,
    TransitionApplicationSerializer,
)
from apps.applications.services import submit_application, transition_application_status
from apps.candidates.models import CandidateProfile
from apps.jobs.models import Job
from apps.resumes.models import Resume


class ApplicationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ApplicationSerializer
    filterset_fields = ["job", "status", "source", "assigned_recruiter", "job__department"]
    search_fields = ["candidate__full_name", "candidate__email", "job__title"]
    ordering_fields = ["applied_at", "updated_at", "status"]

    def get_permissions(self):
        if self.action == "create":
            return [IsCandidate()]
        if self.action == "withdraw":
            return [IsCandidate()]
        if self.action in {"transition", "bulk_transition", "assign_recruiter"}:
            return [IsRecruiterOrAbove()]
        if self.action in {"list", "retrieve", "history"}:
            return [IsAuthenticated()]
        return [IsHiringTeamMember()]

    def get_queryset(self):
        user = self.request.user
        base = Application.objects.select_related(
            "candidate", "job", "job__company", "job__department", "assigned_recruiter", "resume"
        ).prefetch_related("answers__question", "status_history__changed_by")
        if user.is_super_admin():
            return base
        if user.role_code in MEMBER_ROLES:
            return base.filter(candidate__user=user)
        company = get_user_company(user)
        if not company:
            return Application.objects.none()
        qs = base.filter(job__company=company)
        if user.role_code == RoleChoices.HIRING_MANAGER:
            qs = qs.filter(Q(job__hiring_manager=user) | Q(job__hiring_manager__isnull=True))
        elif user.role_code == RoleChoices.INTERVIEWER:
            qs = qs.filter(interviews__assignments__interviewer=user).distinct()
        return qs

    def create(self, request, *args, **kwargs):
        serializer = SubmitApplicationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={"full_name": request.user.full_name, "email": request.user.email},
        )
        job = Job.objects.select_related("company").filter(id=data["job"]).first()
        if not job:
            return Response({"job": ["Job not found."]}, status=404)
        resume = None
        if data.get("resume"):
            resume = Resume.objects.filter(id=data["resume"], candidate=profile).first()
            if not resume:
                return Response({"resume": ["Resume not found."]}, status=404)

        app = submit_application(
            candidate=profile,
            job=job,
            resume=resume,
            cover_letter=data.get("cover_letter", ""),
            source=data.get("source", Application.SourceChoices.PORTAL),
            answers_data=data.get("answers", []),
        )
        return Response(ApplicationSerializer(app).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def transition(self, request, pk=None):
        app = self.get_object()
        serializer = TransitionApplicationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = transition_application_status(
            application_id=app.id,
            target_status=serializer.validated_data["status"],
            actor=request.user,
            comment=serializer.validated_data.get("comment", ""),
            rejection_reason=serializer.validated_data.get("rejection_reason", ""),
        )
        return Response(ApplicationSerializer(updated).data)

    @action(detail=False, methods=["post"], url_path="bulk-transition")
    def bulk_transition(self, request):
        serializer = BulkTransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = get_user_company(request.user)
        app_ids = serializer.validated_data["application_ids"]
        target_status = serializer.validated_data["status"]
        comment = serializer.validated_data.get("comment", "")

        apps_qs = Application.objects.filter(id__in=app_ids, job__company=company)
        if apps_qs.count() != len(set(app_ids)):
            return Response({"detail": "One or more applications were not found in your company."}, status=404)

        updated_list = []
        with transaction.atomic():
            for app in apps_qs:
                updated_list.append(
                    transition_application_status(
                        application_id=app.id,
                        target_status=target_status,
                        actor=request.user,
                        comment=comment,
                    )
                )
        return Response({"updated_count": len(updated_list)})

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        app = self.get_object()
        if app.candidate.user_id != request.user.id:
            return Response(status=403)
        updated = transition_application_status(
            application_id=app.id,
            target_status=Application.StatusChoices.WITHDRAWN,
            actor=request.user,
            comment=request.data.get("comment", "Withdrawn by candidate."),
        )
        return Response(ApplicationSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="assign-recruiter")
    def assign_recruiter(self, request, pk=None):
        app = self.get_object()
        recruiter_id = request.data.get("recruiter_id")
        company = get_user_company(request.user)
        recruiter = User.objects.filter(
            id=recruiter_id,
            company_memberships__company=company,
            company_memberships__is_active=True,
        ).first()
        if not recruiter:
            return Response({"recruiter_id": ["Valid company member required."]}, status=400)
        app.assigned_recruiter = recruiter
        app.save(update_fields=["assigned_recruiter", "updated_at"])
        return Response(ApplicationSerializer(app).data)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        app = self.get_object()
        return Response(ApplicationStatusHistorySerializer(app.status_history.all(), many=True).data)
