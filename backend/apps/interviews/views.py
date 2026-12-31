from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import MEMBER_ROLES, RoleChoices
from apps.accounts.permissions import IsInterviewerOrAbove, IsRecruiterOrAbove, get_user_company
from apps.applications.models import Application
from apps.applications.services import transition_application_status
from apps.applications.state_machine import validate_application_transition
from apps.audit.services import log_audit_event
from apps.interviews.models import Interview
from apps.interviews.serializers import (
    InterviewFeedbackSerializer,
    InterviewSerializer,
    RescheduleInterviewSerializer,
    ScheduleInterviewSerializer,
)
from apps.interviews.services import (
    check_interviewer_conflicts,
    reschedule_interview,
    schedule_interview,
    submit_interview_feedback,
)


class InterviewViewSet(viewsets.ModelViewSet):
    serializer_class = InterviewSerializer
    filterset_fields = ["application", "status", "interview_type", "mode"]
    ordering_fields = ["scheduled_start", "status", "created_at"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        if self.action in {"create", "reschedule", "cancel", "attendance"}:
            return [IsRecruiterOrAbove()]
        if self.action == "feedback":
            return [IsInterviewerOrAbove()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        base = Interview.objects.select_related(
            "application",
            "application__candidate",
            "application__job",
            "application__job__company",
        ).prefetch_related("assignments__interviewer", "feedback_entries__interviewer")
        if user.is_super_admin():
            return base
        if user.role_code in MEMBER_ROLES:
            return base.filter(application__candidate__user=user)
        company = get_user_company(user)
        if not company:
            return Interview.objects.none()
        qs = base.filter(application__job__company=company)
        if user.role_code == RoleChoices.INTERVIEWER:
            qs = qs.filter(assignments__interviewer=user).distinct()
        elif user.role_code == RoleChoices.HIRING_MANAGER:
            qs = qs.filter(
                Q(application__job__hiring_manager=user)
                | Q(application__job__hiring_manager__isnull=True)
            )
        return qs

    def create(self, request, *args, **kwargs):
        serializer = ScheduleInterviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        company = get_user_company(request.user)
        app = Application.objects.select_related("job", "candidate").filter(
            id=data["application"], job__company=company
        ).first()
        if not app:
            return Response({"application": ["Application not found in your company."]}, status=404)

        interview = schedule_interview(
            application=app,
            interviewer_ids=data["interviewer_ids"],
            scheduled_start=data["scheduled_start"],
            scheduled_end=data["scheduled_end"],
            actor=request.user,
            interview_type=data["interview_type"],
            mode=data["mode"],
            timezone_name=data["timezone_name"],
            meeting_link=data.get("meeting_link", ""),
            location=data.get("location", ""),
            instructions=data.get("instructions", ""),
        )
        return Response(
            InterviewSerializer(interview, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):
        interview = self.get_object()
        serializer = RescheduleInterviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = reschedule_interview(
            interview=interview,
            scheduled_start=serializer.validated_data["scheduled_start"],
            scheduled_end=serializer.validated_data["scheduled_end"],
            actor=request.user,
            meeting_link=serializer.validated_data.get("meeting_link"),
            location=serializer.validated_data.get("location"),
        )
        return Response(InterviewSerializer(updated, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        interview = self.get_object()
        reason = request.data.get("reason", "")
        interview.status = Interview.StatusChoices.CANCELLED
        interview.cancellation_reason = reason
        interview.save(update_fields=["status", "cancellation_reason", "updated_at"])
        log_audit_event(
            action="INTERVIEW_CANCELLED",
            module="interviews",
            record_id=interview.id,
            user=request.user,
            company_id=interview.application.job.company_id,
            new_values={"reason": reason},
        )
        from apps.notifications.services import notify_interview_updated

        notify_interview_updated(str(interview.id), "CANCELLED")
        return Response(InterviewSerializer(interview, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def attendance(self, request, pk=None):
        interview = self.get_object()
        new_status = request.data.get("status")
        if new_status not in {
            Interview.StatusChoices.CONFIRMED,
            Interview.StatusChoices.COMPLETED,
            Interview.StatusChoices.NO_SHOW,
        }:
            return Response({"status": ["Invalid attendance status."]}, status=400)
        interview.status = new_status
        interview.save(update_fields=["status", "updated_at"])
        if new_status == Interview.StatusChoices.COMPLETED and validate_application_transition(
            interview.application.status, Application.StatusChoices.INTERVIEW_COMPLETED
        ):
            transition_application_status(
                application_id=interview.application_id,
                target_status=Application.StatusChoices.INTERVIEW_COMPLETED,
                actor=request.user,
                comment="Interview completed.",
            )
        return Response(InterviewSerializer(interview, context={"request": request}).data)

    @action(detail=True, methods=["get", "post"])
    def feedback(self, request, pk=None):
        interview = self.get_object()
        if request.user.role_code in MEMBER_ROLES:
            return Response(status=403)
        if request.method == "GET":
            return Response(
                InterviewFeedbackSerializer(interview.feedback_entries.all(), many=True).data
            )
        if request.user.role_code == RoleChoices.INTERVIEWER and not interview.assignments.filter(
            interviewer=request.user
        ).exists():
            return Response({"detail": "You are not assigned to this interview."}, status=403)
        serializer = InterviewFeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fb = submit_interview_feedback(
            interview=interview, interviewer=request.user, data=serializer.validated_data
        )
        return Response(InterviewFeedbackSerializer(fb).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def calendar(self, request):
        qs = self.get_queryset().exclude(status=Interview.StatusChoices.CANCELLED)
        events = [
            {
                "id": str(iv.id),
                "title": f"{iv.application.candidate.full_name} — {iv.application.job.title} ({iv.interview_type})",
                "start": iv.scheduled_start.isoformat(),
                "end": iv.scheduled_end.isoformat(),
                "status": iv.status,
                "mode": iv.mode,
                "meeting_link": iv.meeting_link,
                "location": iv.location,
            }
            for iv in qs
        ]
        return Response(events)

    @action(detail=False, methods=["post"])
    def check_conflicts(self, request):
        interviewer_ids = request.data.get("interviewer_ids", [])
        start = request.data.get("scheduled_start")
        end = request.data.get("scheduled_end")
        if not interviewer_ids or not start or not end:
            return Response({"detail": "interviewer_ids, scheduled_start, and scheduled_end are required."}, status=400)
        from django.utils.dateparse import parse_datetime

        check_interviewer_conflicts(interviewer_ids, parse_datetime(start), parse_datetime(end))
        return Response({"conflict": False})
