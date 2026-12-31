from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import User
from apps.accounts.permissions import IsSuperAdmin
from apps.audit.services import log_audit_event
from apps.companies.models import CompanyReview
from apps.jobs.models import Job
from apps.moderation.models import ModerationAction, Report
from apps.moderation.serializers import ReportSerializer
from apps.social.models import Comment, Post


class ReportViewSet(viewsets.ModelViewSet):
    serializer_class = ReportSerializer
    filterset_fields = ["status", "target_type"]

    def get_permissions(self):
        if self.action in {"create", "list", "retrieve"}:
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def get_queryset(self):
        if self.request.user.is_super_admin():
            return Report.objects.select_related("reporter").prefetch_related("actions__moderator").all()
        return Report.objects.filter(reporter=self.request.user)

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def act(self, request, pk=None):
        report = self.get_object()
        action_type = request.data.get("action_type")
        notes = request.data.get("notes", "")
        if action_type not in ModerationAction.ActionTypeChoices.values:
            return Response({"action_type": ["Invalid moderation action."]}, status=400)

        if action_type == ModerationAction.ActionTypeChoices.SUSPEND_USER and report.target_type == "USER":
            User.objects.filter(id=report.target_id).update(is_active=False)
        elif action_type == ModerationAction.ActionTypeChoices.CLOSE_JOB and report.target_type == "JOB":
            Job.objects.filter(id=report.target_id).update(status=Job.StatusChoices.CLOSED)
        elif action_type == ModerationAction.ActionTypeChoices.REMOVE_CONTENT:
            if report.target_type == "POST":
                Post.objects.filter(id=report.target_id).update(is_deleted=True)
            elif report.target_type == "COMMENT":
                Comment.objects.filter(id=report.target_id).update(is_deleted=True)
            elif report.target_type == "COMPANY_REVIEW":
                CompanyReview.objects.filter(id=report.target_id).update(
                    moderation_status=CompanyReview.ModerationStatusChoices.REJECTED
                )

        report.status = (
            Report.StatusChoices.DISMISSED
            if action_type == ModerationAction.ActionTypeChoices.DISMISS
            else Report.StatusChoices.RESOLVED
        )
        report.save(update_fields=["status", "updated_at"])
        ModerationAction.objects.create(
            report=report, moderator=request.user, action_type=action_type, notes=notes
        )
        log_audit_event(
            action=f"MODERATION_{action_type}",
            module="moderation",
            record_id=report.id,
            user=request.user,
            new_values={"target_type": report.target_type, "target_id": report.target_id},
        )
        return Response(ReportSerializer(report).data, status=status.HTTP_200_OK)
