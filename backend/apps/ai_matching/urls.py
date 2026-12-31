from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.ai_matching.views import (
    CandidateRecommendedJobsView,
    JobMatchedCandidatesView,
    MatchOverrideView,
    RankJobCandidatesView,
    SemanticCandidateSearchView,
    SimilarCandidatesView,
    SkillTaxonomyViewSet,
)

router = DefaultRouter()
router.register("skill-taxonomy", SkillTaxonomyViewSet, basename="skill-taxonomy")

urlpatterns = [
    path("jobs/<uuid:job_id>/rank/", RankJobCandidatesView.as_view(), name="match-rank-job"),
    path("jobs/<uuid:job_id>/candidates/", JobMatchedCandidatesView.as_view(), name="match-job-candidates"),
    path("candidates/me/recommended-jobs/", CandidateRecommendedJobsView.as_view(), name="match-recommended-jobs"),
    path("candidates/<uuid:candidate_id>/similar/", SimilarCandidatesView.as_view(), name="match-similar-candidates"),
    path("search/semantic/", SemanticCandidateSearchView.as_view(), name="match-semantic-search"),
    path("matches/<uuid:match_id>/override/", MatchOverrideView.as_view(), name="match-override"),
    path("", include(router.urls)),
]
