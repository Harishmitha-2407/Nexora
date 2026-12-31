from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import RoleChoices
from apps.accounts.permissions import IsHiringTeamMember, IsRecruiterOrAbove, get_user_company
from apps.audit.services import log_audit_event
from apps.jobs.filters import JobFilter
from apps.jobs.models import ApplicationQuestion, Job, JobAlert, JobReferral, SavedJob
from apps.jobs.serializers import (
    ApplicationQuestionSerializer,
    JobAlertSerializer,
    JobReferralSerializer,
    JobSerializer,
    SavedJobSerializer,
)
from apps.jobs.services import duplicate_job, transition_job_status


class PublicJobViewSet(viewsets.ReadOnlyModelViewSet):
    """Unauthenticated read-only listing for published active jobs."""

    serializer_class = JobSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    filterset_class = JobFilter
    search_fields = ["title", "description", "location", "company__name", "skills__canonical_name"]
    ordering_fields = ["published_at", "created_at", "salary_min", "min_experience"]
    lookup_field = "slug"

    def get_queryset(self):
        today = timezone.localdate()
        return (
            Job.objects.select_related("company", "department")
            .prefetch_related("skills", "questions")
            .filter(
                status=Job.StatusChoices.PUBLISHED,
                company__is_active=True,
                company__is_deleted=False,
            )
            .filter(Q(application_deadline__isnull=True) | Q(application_deadline__gte=today))
        )


class JobViewSet(viewsets.ModelViewSet):
    """Tenant-isolated job management for Recruiters, Hiring Managers, and Admins."""

    serializer_class = JobSerializer
    filterset_class = JobFilter
    search_fields = ["title", "description", "location", "skills__canonical_name"]
    ordering_fields = ["created_at", "published_at", "status", "title"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [IsHiringTeamMember()]
        return [IsRecruiterOrAbove()]

    def get_queryset(self):
        user = self.request.user
        base = Job.objects.select_related(
            "company", "department", "recruiter", "hiring_manager"
        ).prefetch_related("skills", "questions")
        if user.is_super_admin():
            return base
        company = get_user_company(user)
        if not company:
            return Job.objects.none()
        qs = base.filter(company=company)
        if user.role_code == RoleChoices.HIRING_MANAGER:
            qs = qs.filter(Q(hiring_manager=user) | Q(hiring_manager__isnull=True))
        return qs

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        recruiter = serializer.validated_data.get("recruiter") or self.request.user
        job = serializer.save(company=company, created_by=self.request.user, recruiter=recruiter)
        log_audit_event(
            action="JOB_CREATED",
            module="jobs",
            record_id=job.id,
            user=self.request.user,
            company_id=company.id,
            new_values={"title": job.title, "status": job.status},
        )
        if job.status == Job.StatusChoices.PUBLISHED:
            from apps.smartmatch.tasks import recompute_job_smartmatches_task

            job_id = str(job.id)
            transaction.on_commit(lambda: recompute_job_smartmatches_task.delay(job_id, notify=True))

    def perform_update(self, serializer):
        job = self.get_object()
        prev = {"title": job.title, "status": job.status, "location": job.location}
        updated = serializer.save()
        log_audit_event(
            action="JOB_UPDATED",
            module="jobs",
            record_id=updated.id,
            user=self.request.user,
            company_id=updated.company_id,
            previous_values=prev,
            new_values={"title": updated.title, "status": updated.status, "location": updated.location},
        )
        from apps.smartmatch.tasks import recompute_job_smartmatches_task

        job_id = str(updated.id)
        notify_flag = updated.status == Job.StatusChoices.PUBLISHED
        transaction.on_commit(lambda: recompute_job_smartmatches_task.delay(job_id, notify=notify_flag))

    def perform_destroy(self, instance):
        instance.soft_delete()
        log_audit_event(
            action="JOB_SOFT_DELETED",
            module="jobs",
            record_id=instance.id,
            user=self.request.user,
            company_id=instance.company_id,
        )

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        job = transition_job_status(self.get_object(), Job.StatusChoices.PUBLISHED, request.user)
        return Response(JobSerializer(job).data)

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        job = transition_job_status(self.get_object(), Job.StatusChoices.PAUSED, request.user)
        return Response(JobSerializer(job).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        job = transition_job_status(self.get_object(), Job.StatusChoices.CLOSED, request.user)
        return Response(JobSerializer(job).data)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        job = transition_job_status(self.get_object(), Job.StatusChoices.PUBLISHED, request.user)
        return Response(JobSerializer(job).data)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        job = transition_job_status(self.get_object(), Job.StatusChoices.ARCHIVED, request.user)
        return Response(JobSerializer(job).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        new_job = duplicate_job(self.get_object(), request.user)
        return Response(JobSerializer(new_job).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"])
    def questions(self, request, pk=None):
        job = self.get_object()
        if request.method == "GET":
            return Response(ApplicationQuestionSerializer(job.questions.all(), many=True).data)
        serializer = ApplicationQuestionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        q = ApplicationQuestion.objects.create(job=job, **serializer.validated_data)
        return Response(ApplicationQuestionSerializer(q).data, status=status.HTTP_201_CREATED)


class SavedJobViewSet(viewsets.ModelViewSet):
    serializer_class = SavedJobSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return SavedJob.objects.select_related("job", "job__company").prefetch_related("job__skills").filter(
            user=self.request.user
        )

    def create(self, request, *args, **kwargs):
        job_id = request.data.get("job")
        job = Job.objects.filter(id=job_id, status=Job.StatusChoices.PUBLISHED).first()
        if not job:
            return Response({"job": ["Published job not found."]}, status=404)
        obj, created = SavedJob.objects.get_or_create(user=request.user, job=job)
        return Response(
            SavedJobSerializer(obj).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class JobAlertViewSet(viewsets.ModelViewSet):
    serializer_class = JobAlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return JobAlert.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class JobReferralViewSet(viewsets.ModelViewSet):
    serializer_class = JobReferralSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_super_admin():
            return JobReferral.objects.select_related("job", "job__company", "referrer").all()
        company = get_user_company(user)
        if company:
            return JobReferral.objects.select_related("job", "job__company", "referrer").filter(
                job__company=company
            )
        return JobReferral.objects.select_related("job", "job__company", "referrer").filter(
            referrer=user
        )

    def perform_create(self, serializer):
        serializer.save(referrer=self.request.user)
