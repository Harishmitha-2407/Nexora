from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import (
    IsCandidate,
    IsCompanyAdmin,
    IsHiringTeamMember,
    IsRecruiterOrAbove,
    get_user_company,
)
from apps.ai_matching.engine.embeddings import cosine_similarity
from apps.ai_matching.engine.scorer import score_candidate_for_job, semantic_search_candidates
from apps.ai_matching.models import CandidateJobMatch, SkillTaxonomy
from apps.ai_matching.serializers import (
    CandidateJobMatchSerializer,
    MatchOverrideSerializer,
    SkillTaxonomySerializer,
)
from apps.audit.services import log_audit_event
from apps.candidates.models import CandidateProfile, ConsentRecord
from apps.jobs.models import Job


class SkillTaxonomyViewSet(viewsets.ModelViewSet):
    serializer_class = SkillTaxonomySerializer
    queryset = SkillTaxonomy.objects.all()
    search_fields = ["canonical_name", "category"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [IsHiringTeamMember()]
        return [IsCompanyAdmin()]


class RankJobCandidatesView(APIView):
    permission_classes = [IsRecruiterOrAbove]

    def post(self, request, job_id):
        company = get_user_company(request.user)
        job = Job.objects.filter(id=job_id, company=company).first()
        if not job:
            return Response({"detail": "Job not found."}, status=404)

        # Score applicants + talent-pool candidates
        candidates = CandidateProfile.objects.filter(
            Q(applications__job=job)
            | Q(
                consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                consents__granted=True,
            )
        ).distinct()
        matches = [score_candidate_for_job(cand, job) for cand in candidates]
        matches.sort(key=lambda m: m.effective_score, reverse=True)
        log_audit_event(
            action="AI_MATCHING_RUN",
            module="ai_matching",
            record_id=job.id,
            user=request.user,
            company_id=company.id,
            new_values={"candidates_scored": len(matches)},
        )
        return Response(CandidateJobMatchSerializer(matches, many=True).data)


class JobMatchedCandidatesView(APIView):
    permission_classes = [IsHiringTeamMember]

    def get(self, request, job_id):
        company = get_user_company(request.user)
        job = Job.objects.filter(id=job_id, company=company).first()
        if not job:
            return Response({"detail": "Job not found."}, status=404)
        matches = CandidateJobMatch.objects.select_related(
            "job", "job__company", "candidate", "model_version"
        ).filter(job=job)
        return Response(CandidateJobMatchSerializer(matches, many=True).data)


class CandidateRecommendedJobsView(APIView):
    permission_classes = [IsCandidate]

    def get(self, request):
        profile = request.user.candidate_profile
        active_jobs = Job.objects.select_related("company").prefetch_related("skills").filter(
            status=Job.StatusChoices.PUBLISHED,
            company__is_active=True,
        )[:25]
        matches = [score_candidate_for_job(profile, job) for job in active_jobs]
        matches.sort(key=lambda m: m.overall_score, reverse=True)
        return Response(CandidateJobMatchSerializer(matches, many=True).data)


class SimilarCandidatesView(APIView):
    permission_classes = [IsHiringTeamMember]

    def get(self, request, candidate_id):
        company = get_user_company(request.user)
        pool = CandidateProfile.objects.filter(
            Q(applications__job__company=company)
            | Q(
                consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                consents__granted=True,
            )
        ).distinct()
        target = pool.filter(id=candidate_id).first()
        if not target:
            return Response({"detail": "Candidate not found."}, status=404)
        if not target.embedding_vector:
            return Response([])

        similar = []
        for other in pool.exclude(id=target.id):
            if other.embedding_vector:
                sim = cosine_similarity(target.embedding_vector, other.embedding_vector)
                similar.append(
                    {
                        "candidate_id": str(other.id),
                        "full_name": other.full_name,
                        "headline": other.headline,
                        "location": other.location,
                        "similarity_score": round(sim * 100, 2),
                    }
                )
        similar.sort(key=lambda x: x["similarity_score"], reverse=True)
        return Response(similar[:10])


class SemanticCandidateSearchView(APIView):
    permission_classes = [IsHiringTeamMember]

    def post(self, request):
        query = (request.data.get("query") or "").strip()
        if not query:
            return Response({"query": ["Search query is required."]}, status=400)
        company = get_user_company(request.user)
        pool = CandidateProfile.objects.filter(
            Q(applications__job__company=company)
            | Q(
                consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                consents__granted=True,
            )
        ).distinct()
        return Response({"results": semantic_search_candidates(query, pool)})


class MatchOverrideView(APIView):
    permission_classes = [IsRecruiterOrAbove]

    def post(self, request, match_id):
        company = get_user_company(request.user)
        match = CandidateJobMatch.objects.select_related("job").filter(
            id=match_id, job__company=company
        ).first()
        if not match:
            return Response({"detail": "Match record not found."}, status=404)
        serializer = MatchOverrideSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        prev_score = float(match.effective_score)
        match.overridden_score = serializer.validated_data["overridden_score"]
        match.override_reason = serializer.validated_data["override_reason"]
        match.overridden_by = request.user
        match.overridden_at = timezone.now()
        match.save(
            update_fields=[
                "overridden_score",
                "override_reason",
                "overridden_by",
                "overridden_at",
                "updated_at",
            ]
        )
        log_audit_event(
            action="AI_MATCH_OVERRIDDEN",
            module="ai_matching",
            record_id=match.id,
            user=request.user,
            company_id=company.id,
            previous_values={"score": prev_score},
            new_values={
                "overridden_score": float(match.overridden_score),
                "reason": match.override_reason,
            },
        )
        return Response(CandidateJobMatchSerializer(match).data)
