from django.db.models import Q
from django.http import FileResponse, Http404, HttpResponse
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import MEMBER_ROLES, RoleChoices
from apps.accounts.permissions import IsCandidate, get_user_company
from apps.audit.services import log_audit_event
from apps.candidates.models import CandidateProfile, ConsentRecord
from apps.common.storage import get_private_file_path
from apps.jobs.models import Job
from apps.resumes.models import Resume, ResumeStudioDocument
from apps.resumes.serializers import (
    ResumeParseResultSerializer,
    ResumeSerializer,
    ResumeStudioDocumentSerializer,
)
from apps.resumes.services import create_resume_upload
from apps.resumes.studio import analyze_resume_quality, generate_studio_resume_pdf
from apps.resumes.tasks import parse_resume_task


class ResumeViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ResumeSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["candidate", "parsing_status", "is_primary"]

    def get_queryset(self):
        user = self.request.user
        base = Resume.objects.select_related("candidate", "parse_result").prefetch_related("processing_logs")
        if user.is_super_admin():
            return base
        if user.role_code == RoleChoices.CANDIDATE:
            return base.filter(candidate__user=user)
        company = get_user_company(user)
        if not company:
            return Resume.objects.none()
        if user.role_code == RoleChoices.INTERVIEWER:
            return base.filter(candidate__applications__interviews__assignments__interviewer=user).distinct()
        return base.filter(
            Q(candidate__applications__job__company=company)
            | Q(
                candidate__consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                candidate__consents__granted=True,
            )
        ).distinct()

    @action(detail=False, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def upload(self, request):
        if request.user.role_code not in MEMBER_ROLES:
            return Response({"detail": "Only member/candidate accounts can upload their resume."}, status=403)
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={"full_name": request.user.full_name, "email": request.user.email},
        )
        uploaded_file = request.FILES.get("file")
        is_primary = str(request.data.get("is_primary", "true")).lower() in {"true", "1", "yes"}
        resume, is_duplicate = create_resume_upload(
            profile, uploaded_file, is_primary=is_primary, actor=request.user
        )
        return Response(
            {
                "duplicate_detected": is_duplicate,
                "resume": ResumeSerializer(resume).data,
            },
            status=status.HTTP_200_OK if is_duplicate else status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def reprocess(self, request, pk=None):
        resume = self.get_object()
        if request.user.role_code == RoleChoices.CANDIDATE and resume.candidate.user_id != request.user.id:
            return Response(status=403)
        resume.parsing_status = Resume.ParsingStatusChoices.PENDING
        resume.parsing_error = ""
        resume.save(update_fields=["parsing_status", "parsing_error", "updated_at"])
        parse_resume_task.delay(str(resume.id))
        return Response({"message": "Resume reprocessing queued.", "resume": ResumeSerializer(resume).data})

    @action(detail=True, methods=["patch"], url_path="parse-result")
    def update_parse_result(self, request, pk=None):
        resume = self.get_object()
        if request.user.role_code == RoleChoices.CANDIDATE and resume.candidate.user_id != request.user.id:
            return Response(status=403)
        if not hasattr(resume, "parse_result"):
            return Response({"detail": "Parse result is not available yet."}, status=404)
        serializer = ResumeParseResultSerializer(resume.parse_result, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(is_manually_verified=True)
        log_audit_event(
            action="RESUME_PARSE_CORRECTED",
            module="resumes",
            record_id=resume.id,
            user=request.user,
        )
        return Response(serializer.data)

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        resume = self.get_object()
        path = get_private_file_path(resume.file_path)
        if not path.exists():
            raise Http404("Resume file not found on storage.")
        log_audit_event(
            action="RESUME_ACCESSED",
            module="resumes",
            record_id=resume.id,
            user=request.user,
            company_id=getattr(get_user_company(request.user), "id", None),
        )
        content_type = (
            "application/pdf"
            if resume.file_extension == ".pdf"
            else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        response = FileResponse(open(path, "rb"), content_type=content_type)
        disposition = "inline" if request.query_params.get("inline") == "1" else "attachment"
        response["Content-Disposition"] = f'{disposition}; filename="{resume.original_filename}"'
        return response

    @action(detail=True, methods=["get"])
    def analysis(self, request, pk=None):
        resume = self.get_object()
        job_id = request.query_params.get("job_id")
        target_role = (request.query_params.get("target_role") or "").strip()
        target_job = Job.objects.filter(id=job_id).first() if job_id else None
        return Response(analyze_resume_quality(resume, target_job=target_job, target_role=target_role))


class ResumeStudioViewSet(viewsets.ModelViewSet):
    serializer_class = ResumeStudioDocumentSerializer
    permission_classes = [IsCandidate]

    def get_queryset(self):
        return ResumeStudioDocument.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=self.request.user,
            defaults={"full_name": self.request.user.full_name, "email": self.request.user.email},
        )
        serializer.save(candidate=profile)

    @action(detail=True, methods=["get"], url_path="export-pdf")
    def export_pdf(self, request, pk=None):
        doc_obj = self.get_object()
        pdf_bytes = generate_studio_resume_pdf(doc_obj)
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="nexora-resume-{doc_obj.id}.pdf"'
        return resp
