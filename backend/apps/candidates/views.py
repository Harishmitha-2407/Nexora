import io
from django.db import transaction
from django.db.models import Q
from django.http import FileResponse, Http404, HttpResponse
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RoleChoices
from apps.accounts.permissions import (
    IsCandidate,
    IsHiringTeamMember,
    IsInterviewerOrAbove,
    IsRecruiterOrAbove,
    get_user_company,
)
from apps.audit.services import log_audit_event
from apps.candidates.filters import CandidateFilter
from apps.candidates.models import (
    CandidateNote,
    CandidateProfile,
    CandidateTag,
    Certification,
    ConsentRecord,
    Education,
    Experience,
    Project,
    SavedSearch,
    TalentPool,
    TalentPoolMember,
)
from apps.candidates.serializers import (
    CandidateNoteSerializer,
    CandidateProfileSerializer,
    CandidateTagSerializer,
    CertificationSerializer,
    ConsentRecordSerializer,
    EducationSerializer,
    ExperienceSerializer,
    InterviewerCandidateLimitedSerializer,
    ProjectSerializer,
    RecruiterCandidateSummarySerializer,
    SavedSearchSerializer,
    TalentPoolMemberSerializer,
    TalentPoolSerializer,
)
from apps.common.middleware import get_current_client_ip
from apps.common.storage import delete_private_file, get_private_file_path, save_private_file
from apps.common.validators import validate_image_file


class CandidateSelfProfileView(APIView):
    permission_classes = [IsCandidate]

    def get(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        return Response(CandidateProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = CandidateProfile.objects.get_or_create(
            user=request.user,
            defaults={
                "full_name": request.user.full_name,
                "email": request.user.email,
                "phone": request.user.phone,
            },
        )
        serializer = CandidateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit_event(
            action="CANDIDATE_PROFILE_UPDATED",
            module="candidates",
            record_id=profile.id,
            user=request.user,
        )
        from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

        cand_id = str(profile.id)
        transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=True))
        return Response(serializer.data)


class CandidatePhotoView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    permission_classes = [IsCandidate]

    def post(self, request):
        profile = request.user.candidate_profile
        photo = request.FILES.get("photo")
        ext = validate_image_file(photo)
        old_path = profile.photo_path
        profile.photo_path = save_private_file(photo, f"candidate_photos/{profile.id}", ext)
        profile.save(update_fields=["photo_path", "updated_at"])
        if old_path:
            delete_private_file(old_path)
        return Response({"has_photo": True})

    def get(self, request):
        profile = request.user.candidate_profile
        if not profile.photo_path:
            raise Http404("Profile photo not found.")
        path = get_private_file_path(profile.photo_path)
        if not path.exists():
            raise Http404("Photo missing.")
        return FileResponse(open(path, "rb"))


class CandidateCoverView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    permission_classes = [IsCandidate]

    def post(self, request):
        profile = request.user.candidate_profile
        cover = request.FILES.get("cover")
        ext = validate_image_file(cover)
        old_path = profile.cover_image_path
        profile.cover_image_path = save_private_file(cover, f"candidate_covers/{profile.id}", ext)
        profile.save(update_fields=["cover_image_path", "updated_at"])
        if old_path:
            delete_private_file(old_path)
        return Response({"has_cover": True})

    def get(self, request):
        profile = request.user.candidate_profile
        if not profile.cover_image_path:
            raise Http404("Cover image not found.")
        path = get_private_file_path(profile.cover_image_path)
        if not path.exists():
            raise Http404("Cover image missing.")
        return FileResponse(open(path, "rb"))


class CandidateProfilePdfView(APIView):
    permission_classes = [IsCandidate]

    def get(self, request):
        profile = (
            CandidateProfile.objects.prefetch_related(
                "skills", "experience_entries", "education_entries", "projects", "certifications"
            )
            .filter(user=request.user)
            .first()
        )
        if not profile:
            raise Http404("Profile not found.")

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=letter)
        width, height = letter
        y = height - 48

        def write_line(text: str, font="Helvetica", size=10, step=14):
            nonlocal y
            if y < 54:
                c.showPage()
                y = height - 48
            c.setFont(font, size)
            c.drawString(48, y, text[:105])
            y -= step

        write_line(profile.full_name, font="Helvetica-Bold", size=16, step=20)
        if profile.headline:
            write_line(profile.headline, font="Helvetica-Bold", size=11, step=16)
        loc_parts = [p for p in [profile.city, profile.country, profile.location] if p]
        meta = " | ".join(dict.fromkeys(loc_parts))
        if meta:
            write_line(meta, size=9, step=14)
        links = [u for u in [profile.linkedin_url, profile.github_url, profile.portfolio_url, profile.website_url] if u]
        if links:
            write_line("Links: " + " | ".join(links), size=8, step=16)

        if profile.summary or profile.career_objective:
            write_line("PROFESSIONAL SUMMARY", font="Helvetica-Bold", size=11, step=15)
            for chunk in (profile.summary or profile.career_objective).splitlines()[:8]:
                write_line(chunk, size=9, step=13)
            y -= 4

        skills = [s.canonical_name for s in profile.skills.all()]
        if skills:
            write_line("SKILLS", font="Helvetica-Bold", size=11, step=15)
            write_line(", ".join(skills[:25]), size=9, step=16)

        exps = list(profile.experience_entries.all())
        if exps:
            write_line("EXPERIENCE", font="Helvetica-Bold", size=11, step=15)
            for e in exps[:6]:
                write_line(f"{e.job_title} — {e.company_name} ({e.location or 'Remote'})", font="Helvetica-Bold", size=10, step=13)
                if e.description:
                    write_line(f"  {e.description[:95]}", size=9, step=13)

        edus = list(profile.education_entries.all())
        if edus:
            write_line("EDUCATION", font="Helvetica-Bold", size=11, step=15)
            for ed in edus[:4]:
                write_line(f"{ed.degree} {ed.field_of_study} — {ed.institution}", size=9, step=13)

        projs = list(profile.projects.all())
        if projs:
            write_line("PROJECTS", font="Helvetica-Bold", size=11, step=15)
            for p in projs[:5]:
                write_line(f"{p.title}: {(p.description or '')[:80]}", size=9, step=13)

        c.save()
        buf.seek(0)
        resp = HttpResponse(buf.getvalue(), content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{profile.full_name.replace(" ", "_")}_NEXORA_Profile.pdf"'
        return resp


class BaseCandidateSubItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCandidate]

    def get_queryset(self):
        return self.model_class.objects.filter(candidate__user=self.request.user)

    def perform_create(self, serializer):
        profile = self.request.user.candidate_profile
        serializer.save(candidate=profile)
        from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

        cand_id = str(profile.id)
        transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=True))

    def perform_update(self, serializer):
        instance = serializer.save()
        from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

        cand_id = str(instance.candidate_id)
        transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=True))

    def perform_destroy(self, instance):
        cand_id = str(instance.candidate_id)
        instance.delete()
        from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

        transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=False))


class CandidateEducationViewSet(BaseCandidateSubItemViewSet):
    model_class = Education
    serializer_class = EducationSerializer


class CandidateExperienceViewSet(BaseCandidateSubItemViewSet):
    model_class = Experience
    serializer_class = ExperienceSerializer


class CandidateCertificationViewSet(BaseCandidateSubItemViewSet):
    model_class = Certification
    serializer_class = CertificationSerializer


class CandidateProjectViewSet(BaseCandidateSubItemViewSet):
    model_class = Project
    serializer_class = ProjectSerializer


class CandidateConsentView(APIView):
    permission_classes = [IsCandidate]

    def get(self, request):
        profile = request.user.candidate_profile
        records = ConsentRecord.objects.filter(candidate=profile)
        return Response(ConsentRecordSerializer(records, many=True).data)

    def post(self, request):
        profile = request.user.candidate_profile
        consent_type = request.data.get("consent_type")
        if consent_type not in ConsentRecord.ConsentTypeChoices.values:
            return Response({"consent_type": ["Invalid consent type."]}, status=400)
        granted = bool(request.data.get("granted", True))
        rec, _ = ConsentRecord.objects.update_or_create(
            candidate=profile,
            consent_type=consent_type,
            defaults={"granted": granted, "ip_address": get_current_client_ip() or None},
        )
        log_audit_event(
            action="CONSENT_UPDATED",
            module="candidates",
            record_id=rec.id,
            user=request.user,
            new_values={"consent_type": consent_type, "granted": granted},
        )
        if consent_type == ConsentRecord.ConsentTypeChoices.TALENT_POOL:
            from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

            cand_id = str(profile.id)
            transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=True))
        return Response(ConsentRecordSerializer(rec).data)


class SavedSearchViewSet(viewsets.ModelViewSet):
    serializer_class = SavedSearchSerializer
    permission_classes = [IsRecruiterOrAbove]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company:
            return SavedSearch.objects.none()
        return SavedSearch.objects.filter(company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        serializer.save(company=company, created_by=self.request.user)


class TalentPoolViewSet(viewsets.ModelViewSet):
    serializer_class = TalentPoolSerializer
    permission_classes = [IsRecruiterOrAbove]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company:
            return TalentPool.objects.none()
        return TalentPool.objects.filter(company=company)

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)
        serializer.save(company=company, created_by=self.request.user)

    @action(detail=True, methods=["get", "post"])
    def members(self, request, pk=None):
        pool = self.get_object()
        if request.method == "GET":
            return Response(
                TalentPoolMemberSerializer(pool.members.select_related("candidate"), many=True).data
            )
        cand_id = request.data.get("candidate")
        cand = CandidateProfile.objects.filter(id=cand_id).first()
        if not cand:
            return Response({"candidate": ["Candidate not found."]}, status=404)
        member, _ = TalentPoolMember.objects.get_or_create(
            pool=pool,
            candidate=cand,
            defaults={"added_by": request.user, "notes": request.data.get("notes", "")},
        )
        return Response(TalentPoolMemberSerializer(member).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path="members/(?P<candidate_id>[^/.]+)")
    def remove_member(self, request, pk=None, candidate_id=None):
        pool = self.get_object()
        pool.members.filter(candidate_id=candidate_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class RecruiterCandidateViewSet(viewsets.ReadOnlyModelViewSet):
    """Authorized candidate database & search scoped strictly by company applicants or talent-pool consent."""

    filterset_class = CandidateFilter
    search_fields = [
        "full_name",
        "email",
        "location",
        "headline",
        "summary",
        "skills__canonical_name",
        "experience_entries__company_name",
        "experience_entries__job_title",
        "education_entries__institution",
        "education_entries__degree",
        "certifications__name",
    ]
    ordering_fields = ["created_at", "total_experience_years", "full_name"]

    def get_permissions(self):
        if self.action in {"notes", "tags", "duplicates"}:
            return [IsRecruiterOrAbove()]
        if self.action == "retrieve":
            return [IsInterviewerOrAbove()]
        return [IsHiringTeamMember()]

    def get_serializer_class(self):
        if self.request.user.role_code == RoleChoices.INTERVIEWER:
            return InterviewerCandidateLimitedSerializer
        return RecruiterCandidateSummarySerializer

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["company"] = get_user_company(self.request.user)
        return ctx

    def get_queryset(self):
        user = self.request.user
        base = CandidateProfile.objects.prefetch_related(
            "skills", "education_entries", "experience_entries", "certifications", "projects", "tags"
        )
        if user.is_super_admin():
            return base
        company = get_user_company(user)
        if not company:
            return CandidateProfile.objects.none()

        if user.role_code == RoleChoices.INTERVIEWER:
            return base.filter(
                applications__interviews__assignments__interviewer=user
            ).distinct()

        # Company recruiters/HMs can view candidates who applied to their company OR opted into TALENT_POOL
        return base.filter(
            Q(applications__job__company=company)
            | Q(
                consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                consents__granted=True,
            )
        ).distinct()

    @action(detail=True, methods=["get", "post"])
    def notes(self, request, pk=None):
        candidate = self.get_object()
        company = get_user_company(request.user)
        if request.method == "GET":
            notes_qs = CandidateNote.objects.filter(candidate=candidate, company=company)
            return Response(CandidateNoteSerializer(notes_qs, many=True).data)
        serializer = CandidateNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = serializer.save(candidate=candidate, company=company, author=request.user)
        return Response(CandidateNoteSerializer(note).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post", "delete"])
    def tags(self, request, pk=None):
        candidate = self.get_object()
        company = get_user_company(request.user)
        if request.method == "GET":
            return Response(CandidateTagSerializer(candidate.tags.filter(company=company), many=True).data)
        name = (request.data.get("name") or "").strip()
        if not name:
            return Response({"name": ["Tag name is required."]}, status=400)
        if request.method == "DELETE":
            candidate.tags.filter(company=company, name__iexact=name).delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        tag, _ = CandidateTag.objects.get_or_create(
            candidate=candidate,
            company=company,
            name=name,
            defaults={"created_by": request.user},
        )
        return Response(CandidateTagSerializer(tag).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def duplicates(self, request):
        """Detect potential duplicate candidate profiles by phone or name+location."""
        qs = self.get_queryset()
        seen_phones = {}
        seen_names = {}
        groups = []
        for cand in qs:
            phone_norm = "".join(ch for ch in (cand.phone or "") if ch.isdigit())
            if len(phone_norm) >= 7:
                seen_phones.setdefault(phone_norm, []).append(cand)
            name_key = cand.full_name.strip().lower()
            if name_key:
                seen_names.setdefault(name_key, []).append(cand)

        for key, items in list(seen_phones.items()) + list(seen_names.items()):
            if len(items) > 1:
                groups.append(
                    {
                        "match_key": key,
                        "candidates": [
                            {"id": str(c.id), "full_name": c.full_name, "email": c.email, "phone": c.phone}
                            for c in items
                        ],
                    }
                )
        return Response({"duplicate_groups": groups})
