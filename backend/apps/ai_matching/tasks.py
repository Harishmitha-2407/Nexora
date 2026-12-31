from celery import shared_task
from apps.ai_matching.engine.scorer import score_candidate_for_job
from apps.candidates.models import CandidateProfile
from apps.jobs.models import Job


@shared_task(name="apps.ai_matching.tasks.compute_application_match_task")
def compute_application_match_task(job_id: str, candidate_id: str, resume_id: str | None = None):
    job = Job.objects.select_related("company").prefetch_related("skills").get(id=job_id)
    candidate = CandidateProfile.objects.prefetch_related(
        "skills", "experience_entries", "education_entries", "resumes__parse_result"
    ).get(id=candidate_id)
    resume = None
    if resume_id:
        resume = candidate.resumes.filter(id=resume_id).first()
    match = score_candidate_for_job(candidate, job, resume=resume)
    return {"match_id": str(match.id), "overall_score": float(match.overall_score)}


@shared_task(name="apps.ai_matching.tasks.rank_job_candidates_task")
def rank_job_candidates_task(job_id: str):
    job = Job.objects.select_related("company").prefetch_related("skills").get(id=job_id)
    applicants = CandidateProfile.objects.filter(applications__job=job).distinct()
    count = 0
    for cand in applicants:
        score_candidate_for_job(cand, job)
        count += 1
    return {"job_id": job_id, "ranked_candidates": count}
