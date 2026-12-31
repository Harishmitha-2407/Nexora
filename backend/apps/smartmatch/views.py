from collections import Counter
from django.db import transaction
from django.db.models import Avg, Count, Max, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import IsHiringTeamMember, IsRecruiterOrAbove, get_user_company
from apps.applications.models import Application
from apps.applications.services import transition_application_status
from apps.audit.services import log_audit_event
from apps.candidates.models import (
    CandidateNote,
    CandidateProfile,
    ConsentRecord,
    TalentPool,
    TalentPoolMember,
)
from apps.jobs.models import Job, JobAlert, SavedJob
from apps.jobs.serializers import JobAlertSerializer
from apps.notifications.models import Notification
from apps.notifications.services import create_in_app_notification
from apps.smartmatch.models import (
    CandidateJobPreference,
    CandidateRecommendation,
    JobRecommendation,
    RecommendationHistory,
)
from apps.smartmatch.serializers import (
    CandidateJobPreferenceSerializer,
    CandidateRecommendationSerializer,
    JobRecommendationSerializer,
    RecommendationHistorySerializer,
)
from apps.smartmatch.services import recompute_recommendations_for_candidate
from apps.smartmatch.tasks import (
    recompute_candidate_smartmatches_task,
    recompute_job_smartmatches_task,
)


def _get_or_create_candidate_profile(user):
    profile, _ = CandidateProfile.objects.get_or_create(
        user=user,
        defaults={
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone or "",
        },
    )
    return profile


class SmartMatchJobListView(generics.ListAPIView):
    """Candidate SmartMatch job recommendations backed by real PostgreSQL/DB records."""

    serializer_class = JobRecommendationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        profile = _get_or_create_candidate_profile(self.request.user)
        qs = (
            JobRecommendation.objects.select_related("job", "job__company", "model_version", "candidate__user")
            .prefetch_related("job__skills")
            .filter(
                candidate=profile,
                job__status=Job.StatusChoices.PUBLISHED,
                job__is_deleted=False,
                job__company__is_active=True,
                job__company__is_deleted=False,
            )
        )

        # If recommendations have not been computed yet and published jobs exist, compute synchronously once
        if not qs.exists() and Job.objects.filter(status=Job.StatusChoices.PUBLISHED, is_deleted=False).exists():
            recompute_recommendations_for_candidate(str(profile.id), notify=False)
            qs = (
                JobRecommendation.objects.select_related("job", "job__company", "model_version", "candidate__user")
                .prefetch_related("job__skills")
                .filter(
                    candidate=profile,
                    job__status=Job.StatusChoices.PUBLISHED,
                    job__is_deleted=False,
                    job__company__is_active=True,
                    job__company__is_deleted=False,
                )
            )

        tab = self.request.query_params.get("tab", "all")
        if tab != "dismissed":
            qs = qs.exclude(status=JobRecommendation.StatusChoices.DISMISSED)

        if tab == "high_relevance":
            qs = qs.filter(match_score__gte=65)
        elif tab == "projects":
            qs = qs.filter(matched_from_projects=True)
        elif tab == "resume":
            qs = qs.filter(matched_from_resume=True)
        elif tab == "saved":
            saved_job_ids = SavedJob.objects.filter(user=self.request.user).values_list("job_id", flat=True)
            qs = qs.filter(Q(status=JobRecommendation.StatusChoices.SAVED) | Q(job_id__in=saved_job_ids))
        elif tab == "applied":
            applied_job_ids = Application.objects.filter(candidate=profile).values_list("job_id", flat=True)
            qs = qs.filter(Q(status=JobRecommendation.StatusChoices.APPLIED) | Q(job_id__in=applied_job_ids))

        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(job__title__icontains=q)
                | Q(job__company__name__icontains=q)
                | Q(job__location__icontains=q)
                | Q(explanation_summary__icontains=q)
            )

        work_mode = self.request.query_params.get("work_mode", "").strip()
        if work_mode:
            qs = qs.filter(job__work_mode=work_mode)

        employment_type = self.request.query_params.get("employment_type", "").strip()
        if employment_type:
            qs = qs.filter(job__employment_type=employment_type)

        min_score = self.request.query_params.get("min_score")
        if min_score:
            try:
                qs = qs.filter(match_score__gte=float(min_score))
            except ValueError:
                pass

        ordering = self.request.query_params.get("ordering", "-match_score")
        allowed_ordering = {
            "-match_score": ("-match_score", "-updated_at"),
            "latest": ("-job__published_at", "-match_score"),
            "-job__published_at": ("-job__published_at", "-match_score"),
            "salary": ("-job__salary_max", "-match_score"),
            "-job__salary_max": ("-job__salary_max", "-match_score"),
        }
        return qs.order_by(*allowed_ordering.get(ordering, ("-match_score", "-updated_at")))

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        profile = _get_or_create_candidate_profile(self.request.user)
        ctx["saved_job_ids"] = set(
            SavedJob.objects.filter(user=self.request.user).values_list("job_id", flat=True)
        )
        ctx["applied_job_ids"] = set(
            Application.objects.filter(candidate=profile).values_list("job_id", flat=True)
        )
        return ctx


class SmartMatchJobDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        profile = _get_or_create_candidate_profile(request.user)
        rec = (
            JobRecommendation.objects.select_related("job", "job__company", "model_version")
            .prefetch_related("job__skills")
            .filter(candidate=profile)
            .filter(Q(id=pk) | Q(job_id=pk))
            .first()
        )
        if not rec:
            return Response({"detail": "Job recommendation not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(JobRecommendationSerializer(rec).data)


class SmartMatchJobActionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk, action_name):
        profile = _get_or_create_candidate_profile(request.user)
        rec = (
            JobRecommendation.objects.select_related("job", "job__company")
            .filter(candidate=profile)
            .filter(Q(id=pk) | Q(job_id=pk))
            .first()
        )
        if not rec:
            return Response({"detail": "Job recommendation not found."}, status=status.HTTP_404_NOT_FOUND)

        if action_name == "save":
            SavedJob.objects.get_or_create(user=request.user, job=rec.job)
            rec.status = JobRecommendation.StatusChoices.SAVED
            rec.save(update_fields=["status", "updated_at"])
            RecommendationHistory.objects.create(
                user=request.user,
                direction="CANDIDATE_TO_JOB",
                job=rec.job,
                candidate=profile,
                match_score=rec.match_score,
                event="SAVED",
                details=f"Candidate saved recommendation for {rec.job.title}.",
            )
        elif action_name == "unsave":
            SavedJob.objects.filter(user=request.user, job=rec.job).delete()
            rec.status = JobRecommendation.StatusChoices.ACTIVE
            rec.save(update_fields=["status", "updated_at"])
        elif action_name == "dismiss":
            rec.status = JobRecommendation.StatusChoices.DISMISSED
            rec.save(update_fields=["status", "updated_at"])
            RecommendationHistory.objects.create(
                user=request.user,
                direction="CANDIDATE_TO_JOB",
                job=rec.job,
                candidate=profile,
                match_score=rec.match_score,
                event="DISMISSED",
                details=f"Candidate dismissed recommendation for {rec.job.title}.",
            )
        else:
            return Response({"detail": "Unsupported action."}, status=status.HTTP_400_BAD_REQUEST)

        return Response(JobRecommendationSerializer(rec).data)


class SmartMatchRefreshCandidateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = _get_or_create_candidate_profile(request.user)
        transaction.on_commit(
            lambda: recompute_candidate_smartmatches_task.delay(str(profile.id), notify=True)
        )
        return Response(
            {"detail": "SmartMatch recalculation queued.", "candidate_id": str(profile.id)},
            status=status.HTTP_202_ACCEPTED,
        )


class SmartMatchRecommendedCompaniesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = _get_or_create_candidate_profile(request.user)
        rows = (
            JobRecommendation.objects.filter(
                candidate=profile,
                job__status=Job.StatusChoices.PUBLISHED,
                job__is_deleted=False,
                job__company__is_active=True,
                job__company__is_deleted=False,
            )
            .exclude(status=JobRecommendation.StatusChoices.DISMISSED)
            .values(
                "job__company__id",
                "job__company__name",
                "job__company__slug",
                "job__company__industry",
                "job__company__location",
            )
            .annotate(
                avg_match_score=Avg("match_score"),
                top_match_score=Max("match_score"),
                matching_jobs_count=Count("id"),
            )
            .order_by("-top_match_score", "-matching_jobs_count")[:12]
        )
        data = [
            {
                "company_id": str(r["job__company__id"]),
                "name": r["job__company__name"],
                "slug": r["job__company__slug"],
                "industry": r["job__company__industry"],
                "location": r["job__company__location"],
                "avg_match_score": round(float(r["avg_match_score"] or 0), 1),
                "top_match_score": round(float(r["top_match_score"] or 0), 1),
                "matching_jobs_count": r["matching_jobs_count"],
            }
            for r in rows
        ]
        return Response(data)


class SmartMatchSkillGapSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = _get_or_create_candidate_profile(request.user)
        recs = JobRecommendation.objects.filter(
            candidate=profile,
            job__status=Job.StatusChoices.PUBLISHED,
            job__is_deleted=False,
        ).exclude(status=JobRecommendation.StatusChoices.DISMISSED)[:25]

        missing_counter = Counter()
        matching_counter = Counter()
        for r in recs:
            for s in r.missing_skills or []:
                missing_counter[s] += 1
            for s in r.matching_skills or []:
                matching_counter[s] += 1

        return Response(
            {
                "missing_skills": [
                    {"skill": skill, "jobs_requiring": cnt}
                    for skill, cnt in missing_counter.most_common(12)
                ],
                "strongest_matching_skills": [
                    {"skill": skill, "jobs_matched": cnt}
                    for skill, cnt in matching_counter.most_common(12)
                ],
            }
        )


class SmartMatchHistoryView(generics.ListAPIView):
    serializer_class = RecommendationHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return RecommendationHistory.objects.select_related("job", "job__company", "candidate").filter(
            user=self.request.user
        )


class CandidateJobPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        pref, _ = CandidateJobPreference.objects.get_or_create(user=request.user)
        return Response(CandidateJobPreferenceSerializer(pref).data)

    def put(self, request):
        return self._save(request, partial=False)

    def patch(self, request):
        return self._save(request, partial=True)

    @transaction.atomic
    def _save(self, request, partial: bool):
        pref, _ = CandidateJobPreference.objects.get_or_create(user=request.user)
        serializer = CandidateJobPreferenceSerializer(pref, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        profile = _get_or_create_candidate_profile(request.user)
        transaction.on_commit(
            lambda: recompute_candidate_smartmatches_task.delay(str(profile.id), notify=False)
        )
        return Response(serializer.data)


class SmartMatchAlertViewSet(viewsets.ModelViewSet):
    serializer_class = JobAlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return JobAlert.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        alert = self.get_object()
        alert.is_paused = True
        alert.is_active = False
        alert.save(update_fields=["is_paused", "is_active", "updated_at"])
        return Response(JobAlertSerializer(alert).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        alert = self.get_object()
        alert.is_paused = False
        alert.is_active = True
        alert.save(update_fields=["is_paused", "is_active", "updated_at"])
        return Response(JobAlertSerializer(alert).data)


# ===================== RECRUITER SMARTMATCH =====================


class RecruiterSmartMatchCandidateListView(generics.ListAPIView):
    serializer_class = CandidateRecommendationSerializer
    permission_classes = [IsHiringTeamMember]

    def get_queryset(self):
        company = get_user_company(self.request.user)
        if not company and not self.request.user.is_super_admin():
            return CandidateRecommendation.objects.none()

        qs = (
            CandidateRecommendation.objects.select_related("job", "candidate", "company", "model_version")
            .prefetch_related("candidate__skills", "candidate__projects")
            .filter(
                job__status=Job.StatusChoices.PUBLISHED,
                job__is_deleted=False,
                candidate__is_deleted=False,
                candidate__user__is_active=True,
            )
        )
        if company:
            qs = qs.filter(company=company)

        job_id = self.kwargs.get("job_id") or self.request.query_params.get("job_id")
        if job_id:
            if company and not Job.objects.filter(id=job_id, company=company).exists():
                return CandidateRecommendation.objects.none()
            qs = qs.filter(job_id=job_id)

        tab = self.request.query_params.get("tab", "all")
        if tab == "new":
            qs = qs.filter(status=CandidateRecommendation.StatusChoices.NEW)
        elif tab == "saved":
            qs = qs.filter(
                status__in=[
                    CandidateRecommendation.StatusChoices.SAVED,
                    CandidateRecommendation.StatusChoices.SHORTLISTED,
                ]
            )
        elif tab == "reviewed":
            qs = qs.exclude(status=CandidateRecommendation.StatusChoices.NEW)
        else:
            qs = qs.exclude(status=CandidateRecommendation.StatusChoices.DISMISSED)

        min_score = self.request.query_params.get("min_score")
        if min_score:
            try:
                qs = qs.filter(match_score__gte=float(min_score))
            except ValueError:
                pass

        min_exp = self.request.query_params.get("min_experience")
        if min_exp:
            try:
                qs = qs.filter(candidate__total_experience_years__gte=float(min_exp))
            except ValueError:
                pass

        location = self.request.query_params.get("location", "").strip()
        if location:
            qs = qs.filter(candidate__location__icontains=location)

        skill = self.request.query_params.get("skill", "").strip()
        if skill:
            qs = qs.filter(candidate__skills__canonical_name__icontains=skill).distinct()

        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(candidate__full_name__icontains=q)
                | Q(candidate__headline__icontains=q)
                | Q(candidate__location__icontains=q)
                | Q(job__title__icontains=q)
                | Q(explanation_summary__icontains=q)
            )

        return qs.order_by("-match_score", "-updated_at")

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        company = get_user_company(self.request.user)
        if company:
            apps = list(Application.objects.filter(job__company=company).order_by("applied_at"))
            ctx["company_applied_candidate_ids"] = {a.candidate_id for a in apps}
            ctx["job_application_map"] = {(a.candidate_id, a.job_id): a for a in apps}
        ctx["recruiter_contact_candidate_ids"] = set(
            ConsentRecord.objects.filter(
                consent_type=ConsentRecord.ConsentTypeChoices.RECRUITER_CONTACT,
                granted=True,
            ).values_list("candidate_id", flat=True)
        )
        return ctx


class RecruiterSmartMatchCandidateDetailView(APIView):
    permission_classes = [IsHiringTeamMember]

    def get(self, request, pk):
        company = get_user_company(request.user)
        qs = CandidateRecommendation.objects.select_related(
            "job", "candidate", "company", "model_version"
        ).prefetch_related("candidate__skills", "candidate__projects")
        if company:
            qs = qs.filter(company=company)
        rec = qs.filter(Q(id=pk) | Q(candidate_id=pk)).order_by("-match_score").first()
        if not rec:
            return Response({"detail": "Candidate recommendation not found."}, status=status.HTTP_404_NOT_FOUND)
        if rec.status == CandidateRecommendation.StatusChoices.NEW:
            rec.status = CandidateRecommendation.StatusChoices.REVIEWED
            rec.save(update_fields=["status", "updated_at"])
        return Response(CandidateRecommendationSerializer(rec).data)


class RecruiterSmartMatchActionView(APIView):
    permission_classes = [IsRecruiterOrAbove]

    @transaction.atomic
    def post(self, request, pk, action_name):
        company = get_user_company(request.user)
        qs = CandidateRecommendation.objects.select_related("job", "candidate", "company", "candidate__user")
        if company:
            qs = qs.filter(company=company)
        rec = qs.filter(Q(id=pk) | Q(candidate_id=pk)).order_by("-match_score").first()
        if not rec:
            return Response({"detail": "Candidate recommendation not found."}, status=status.HTTP_404_NOT_FOUND)

        target_company = company or rec.company
        if action_name == "shortlist":
            rec.status = CandidateRecommendation.StatusChoices.SHORTLISTED
            rec.save(update_fields=["status", "updated_at"])
            pool, _ = TalentPool.objects.get_or_create(
                company=target_company,
                name="SmartMatch Shortlist",
                defaults={"description": "Candidates shortlisted via NEXORA SmartMatch", "created_by": request.user},
            )
            TalentPoolMember.objects.get_or_create(
                pool=pool,
                candidate=rec.candidate,
                defaults={"added_by": request.user, "notes": f"Shortlisted for {rec.job.title}"},
            )
            log_audit_event(
                user=request.user,
                company_id=target_company.id,
                action="SMARTMATCH_SHORTLIST",
                module="smartmatch",
                record_id=rec.id,
                new_values={"candidate_id": str(rec.candidate_id), "job_id": str(rec.job_id)},
            )
        elif action_name == "add-to-pool":
            pool_name = (request.data.get("pool_name") or "SmartMatch Talent Pool").strip()
            pool, _ = TalentPool.objects.get_or_create(
                company=target_company,
                name=pool_name,
                defaults={"description": "Curated SmartMatch talent pool", "created_by": request.user},
            )
            TalentPoolMember.objects.get_or_create(
                pool=pool,
                candidate=rec.candidate,
                defaults={"added_by": request.user, "notes": request.data.get("notes", "")},
            )
            rec.status = CandidateRecommendation.StatusChoices.SAVED
            rec.save(update_fields=["status", "updated_at"])
            log_audit_event(
                user=request.user,
                company_id=target_company.id,
                action="SMARTMATCH_ADD_TALENT_POOL",
                module="smartmatch",
                record_id=rec.id,
                new_values={"pool": pool_name, "candidate_id": str(rec.candidate_id)},
            )
        elif action_name == "note":
            content = (request.data.get("content") or "").strip()
            if not content:
                return Response({"detail": "Note content is required."}, status=status.HTTP_400_BAD_REQUEST)
            CandidateNote.objects.create(
                candidate=rec.candidate,
                company=target_company,
                author=request.user,
                content=content,
                is_private=True,
            )
            log_audit_event(
                user=request.user,
                company_id=target_company.id,
                action="SMARTMATCH_CANDIDATE_NOTE",
                module="smartmatch",
                record_id=rec.candidate_id,
            )
        elif action_name == "invite":
            existing_app = (
                Application.objects.filter(candidate=rec.candidate, job=rec.job)
                .order_by("-applied_at")
                .first()
            )
            if existing_app and existing_app.status not in {
                Application.StatusChoices.WITHDRAWN,
                Application.StatusChoices.REJECTED,
            }:
                return Response(
                    {"detail": "Candidate has already applied to this job — advance them in the hiring pipeline."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            has_applied = Application.objects.filter(candidate=rec.candidate, job__company=target_company).exists()
            has_consent = ConsentRecord.objects.filter(
                candidate=rec.candidate,
                consent_type=ConsentRecord.ConsentTypeChoices.RECRUITER_CONTACT,
                granted=True,
            ).exists()
            if not has_applied and not has_consent:
                return Response(
                    {"detail": "Candidate has not opted into direct recruiter contact."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            rec.status = CandidateRecommendation.StatusChoices.INVITED
            rec.save(update_fields=["status", "updated_at"])
            create_in_app_notification(
                user=rec.candidate.user,
                category=Notification.CategoryChoices.AI_MATCH,
                title=f"Invitation to Apply: {rec.job.title}",
                message=f"{target_company.name} invited you to apply for {rec.job.title} ({round(float(rec.match_score))}% SmartMatch).",
                related_model="Job",
                related_id=rec.job.slug,
            )
            log_audit_event(
                user=request.user,
                company_id=target_company.id,
                action="SMARTMATCH_INVITE",
                module="smartmatch",
                record_id=rec.id,
                new_values={"candidate_id": str(rec.candidate_id), "job_id": str(rec.job_id)},
            )
        elif action_name == "move-to-pipeline":
            app = (
                Application.objects.filter(candidate=rec.candidate, job=rec.job)
                .order_by("-applied_at")
                .first()
            )
            if not app:
                return Response(
                    {"detail": "Candidate has not applied to this job yet. Invite them to apply first."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if app.status in {Application.StatusChoices.WITHDRAWN, Application.StatusChoices.REJECTED}:
                return Response(
                    {
                        "detail": f"Candidate's application was {app.status.lower()} and cannot be moved into the active pipeline."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            explicit_status = request.data.get("status")
            already_in_pipeline_stages = {
                Application.StatusChoices.SHORTLISTED,
                Application.StatusChoices.ASSESSMENT,
                Application.StatusChoices.INTERVIEW,
                Application.StatusChoices.INTERVIEW_SCHEDULED,
                Application.StatusChoices.INTERVIEW_COMPLETED,
                Application.StatusChoices.FINAL_REVIEW,
                Application.StatusChoices.SELECTED,
                Application.StatusChoices.OFFERED,
                Application.StatusChoices.OFFER_SENT,
                Application.StatusChoices.HIRED,
            }
            if explicit_status:
                if explicit_status != app.status:
                    transition_application_status(
                        application_id=app.id,
                        target_status=explicit_status,
                        actor=request.user,
                        comment=request.data.get("note", "Moved in pipeline from SmartMatch recommendation."),
                    )
            elif app.status not in already_in_pipeline_stages:
                transition_application_status(
                    application_id=app.id,
                    target_status=Application.StatusChoices.SHORTLISTED,
                    actor=request.user,
                    comment=request.data.get("note", "Moved to pipeline from SmartMatch recommendation."),
                )
            rec.status = CandidateRecommendation.StatusChoices.SHORTLISTED
            rec.save(update_fields=["status", "updated_at"])
        else:
            return Response({"detail": "Unsupported action."}, status=status.HTTP_400_BAD_REQUEST)

        RecommendationHistory.objects.create(
            user=request.user,
            direction="RECRUITER_TO_CANDIDATE",
            job=rec.job,
            candidate=rec.candidate,
            match_score=rec.match_score,
            event=action_name.upper(),
            details=f"Recruiter performed {action_name} for {rec.candidate.full_name} on {rec.job.title}.",
        )
        return Response(CandidateRecommendationSerializer(rec).data)


class RecruiterSmartMatchJobRefreshView(APIView):
    permission_classes = [IsRecruiterOrAbove]

    def post(self, request, job_id):
        company = get_user_company(request.user)
        job = get_object_or_404(Job, id=job_id, is_deleted=False)
        if company and job.company_id != company.id:
            return Response({"detail": "Cannot access another company's job."}, status=status.HTTP_403_FORBIDDEN)
        transaction.on_commit(lambda: recompute_job_smartmatches_task.delay(str(job.id), notify=True))
        return Response(
            {"detail": "Candidate SmartMatch recalculation queued.", "job_id": str(job.id)},
            status=status.HTTP_202_ACCEPTED,
        )
