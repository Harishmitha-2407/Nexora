import time
from decimal import Decimal
from django.db.models import Q
from django.utils import timezone
from apps.accounts.models import RoleChoices
from apps.candidates.models import CandidateProfile, ConsentRecord
from apps.companies.models import CompanyMembership
from apps.jobs.models import Job
from apps.notifications.models import Notification
from apps.notifications.services import create_in_app_notification, queue_templated_email
from apps.profiles.models import ProfilePrivacySetting
from apps.common.sqlite_guard import sqlite_write_guard
from apps.smartmatch.engine import compute_smartmatch_pair
from apps.smartmatch.models import (
    CandidateJobPreference,
    CandidateRecommendation,
    JobRecommendation,
    MatchingTaskLog,
    RecommendationHistory,
    SmartMatchNotification,
)

MEANINGFUL_SCORE_DELTA = Decimal("5.00")


def _active_jobs_queryset():
    today = timezone.localdate()
    return (
        Job.objects.select_related("company", "department")
        .prefetch_related("skills")
        .filter(
            status=Job.StatusChoices.PUBLISHED,
            is_deleted=False,
            company__is_active=True,
            company__is_deleted=False,
        )
        .filter(Q(application_deadline__isnull=True) | Q(application_deadline__gte=today))
    )


def _discoverable_candidates_for_company(company):
    """
    Respect candidate visibility & privacy rules:
    Include candidates who applied to this company OR opted into recruiter discovery & TALENT_POOL.
    """
    return (
        CandidateProfile.objects.select_related("user")
        .prefetch_related("skills", "projects", "experience_entries", "education_entries", "resumes__parse_result")
        .filter(is_deleted=False, user__is_active=True)
        .filter(
            Q(applications__job__company=company)
            | (
                Q(
                    consents__consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL,
                    consents__granted=True,
                )
                & ~Q(user__privacy_settings__profile_visibility=ProfilePrivacySetting.VisibilityChoices.PRIVATE)
                & ~Q(user__privacy_settings__allow_recruiter_discovery=False)
            )
        )
        .distinct()
    )


def _notify_candidate_if_eligible(rec: JobRecommendation):
    user = rec.candidate.user
    pref, _ = CandidateJobPreference.objects.get_or_create(user=user)
    if pref.alerts_paused:
        return
    if float(rec.match_score) < float(pref.min_relevance_threshold):
        return

    # Duplicate prevention: skip if already notified at similar or higher score
    if rec.last_notified_score is not None and (
        rec.match_score - rec.last_notified_score
    ) < MEANINGFUL_SCORE_DELTA:
        return

    dedup_key = f"cand:{user.id}:job:{rec.job_id}"
    sent_any = False

    if pref.in_app_notifications:
        create_in_app_notification(
            user=user,
            category=Notification.CategoryChoices.AI_MATCH,
            title=f"New Job Matching Your Profile ({round(float(rec.match_score))}%)",
            message=f"{rec.job.title} at {rec.job.company.name} ({rec.job.location or 'Flexible'}) matches your skills.",
            related_model="Job",
            related_id=rec.job.slug,
        )
        SmartMatchNotification.objects.create(
            user=user,
            job=rec.job,
            candidate=rec.candidate,
            channel=SmartMatchNotification.ChannelChoices.IN_APP,
            recommendation_score=rec.match_score,
            dedup_key=dedup_key,
        )
        sent_any = True

    if pref.email_notifications and pref.instant_alerts:
        queue_templated_email(
            user=user,
            recipient_email=user.email,
            template_key="APPLICATION_STATUS_UPDATE",
            context_data={
                "full_name": user.full_name,
                "job_title": rec.job.title,
                "company_name": rec.job.company.name,
                "status": f"SmartMatch Recommendation ({round(float(rec.match_score))}% Relevance)",
            },
            company=rec.job.company,
        )
        SmartMatchNotification.objects.create(
            user=user,
            job=rec.job,
            candidate=rec.candidate,
            channel=SmartMatchNotification.ChannelChoices.EMAIL,
            recommendation_score=rec.match_score,
            dedup_key=dedup_key,
        )
        sent_any = True

    if sent_any:
        rec.last_notified_score = rec.match_score
        rec.last_notified_at = timezone.now()
        rec.save(update_fields=["last_notified_score", "last_notified_at", "updated_at"])


def _notify_recruiters_if_eligible(rec: CandidateRecommendation):
    if float(rec.match_score) < 60.0:
        return
    if rec.last_notified_score is not None and (
        rec.match_score - rec.last_notified_score
    ) < MEANINGFUL_SCORE_DELTA:
        return

    members = CompanyMembership.objects.select_related("user").filter(
        company=rec.company,
        is_active=True,
        role_code__in=[RoleChoices.COMPANY_ADMIN, RoleChoices.RECRUITER],
    )
    notified = False
    for m in members:
        dedup_key = f"recruiter:{m.user_id}:job:{rec.job_id}:cand:{rec.candidate_id}"
        if SmartMatchNotification.objects.filter(
            dedup_key=dedup_key, recommendation_score__gte=rec.match_score - MEANINGFUL_SCORE_DELTA
        ).exists():
            continue
        create_in_app_notification(
            user=m.user,
            category=Notification.CategoryChoices.AI_MATCH,
            title=f"New Candidate Matches {rec.job.title} ({round(float(rec.match_score))}%)",
            message=f"{rec.candidate.full_name} matches your job with skills: {', '.join(rec.matching_skills[:4])}.",
            related_model="CandidateProfile",
            related_id=str(rec.candidate_id),
        )
        SmartMatchNotification.objects.create(
            user=m.user,
            job=rec.job,
            candidate=rec.candidate,
            channel=SmartMatchNotification.ChannelChoices.IN_APP,
            recommendation_score=rec.match_score,
            dedup_key=dedup_key,
        )
        notified = True

    if notified:
        rec.last_notified_score = rec.match_score
        rec.last_notified_at = timezone.now()
        rec.save(update_fields=["last_notified_score", "last_notified_at", "updated_at"])


def recompute_recommendations_for_candidate(candidate_id: str, notify: bool = True) -> int:
    with sqlite_write_guard():
        return _recompute_recommendations_for_candidate_impl(candidate_id, notify=notify)


def _recompute_recommendations_for_candidate_impl(candidate_id: str, notify: bool = True) -> int:
    start = time.monotonic()
    log = MatchingTaskLog.objects.create(
        trigger_type="CANDIDATE_PROFILE_CHANGE", target_id=str(candidate_id), status="STARTED"
    )
    try:
        candidate = (
            CandidateProfile.objects.select_related("user")
            .prefetch_related("skills", "projects", "experience_entries", "education_entries", "resumes__parse_result")
            .get(id=candidate_id)
        )
        active_jobs = list(_active_jobs_queryset())
        active_ids = {j.id for j in active_jobs}

        # Remove recommendations for closed/expired/unpublished jobs
        JobRecommendation.objects.filter(candidate=candidate).exclude(job_id__in=active_ids).delete()

        count = 0
        for job in active_jobs:
            res = compute_smartmatch_pair(candidate, job)
            rec, created = JobRecommendation.objects.update_or_create(
                candidate=candidate,
                job=job,
                defaults={
                    "model_version": res["model_version"],
                    "match_score": Decimal(str(res["match_score"])),
                    "required_skill_score": Decimal(str(res["required_skill_score"])),
                    "semantic_score": Decimal(str(res["semantic_score"])),
                    "experience_score": Decimal(str(res["experience_score"])),
                    "project_score": Decimal(str(res["project_score"])),
                    "preferred_skill_score": Decimal(str(res["preferred_skill_score"])),
                    "location_workmode_score": Decimal(str(res["location_workmode_score"])),
                    "matching_skills": res["matching_skills"],
                    "missing_skills": res["missing_skills"],
                    "preferred_skills_found": res["preferred_skills_found"],
                    "explanation_points": res["explanation_points"],
                    "explanation_summary": res["explanation_summary"],
                    "matched_from_projects": res["matched_from_projects"],
                    "matched_from_resume": res["matched_from_resume"],
                },
            )
            RecommendationHistory.objects.create(
                user=candidate.user,
                direction="CANDIDATE_TO_JOB",
                job=job,
                candidate=candidate,
                match_score=rec.match_score,
                event="CREATED" if created else "RECALCULATED",
                details=rec.explanation_summary[:400],
            )
            # Also update Recruiter-facing CandidateRecommendation if discoverable
            if _discoverable_candidates_for_company(job.company).filter(id=candidate.id).exists():
                crec, _ = CandidateRecommendation.objects.update_or_create(
                    job=job,
                    candidate=candidate,
                    defaults={
                        "company": job.company,
                        "model_version": res["model_version"],
                        "match_score": Decimal(str(res["match_score"])),
                        "required_skill_score": Decimal(str(res["required_skill_score"])),
                        "semantic_score": Decimal(str(res["semantic_score"])),
                        "experience_score": Decimal(str(res["experience_score"])),
                        "project_score": Decimal(str(res["project_score"])),
                        "preferred_skill_score": Decimal(str(res["preferred_skill_score"])),
                        "location_workmode_score": Decimal(str(res["location_workmode_score"])),
                        "matching_skills": res["matching_skills"],
                        "missing_skills": res["missing_skills"],
                        "explanation_points": res["explanation_points"],
                        "explanation_summary": res["explanation_summary"],
                    },
                )
                if notify:
                    _notify_recruiters_if_eligible(crec)
            else:
                CandidateRecommendation.objects.filter(job=job, candidate=candidate).delete()

            if notify:
                _notify_candidate_if_eligible(rec)
            count += 1

        log.status = "COMPLETED"
        log.processed_count = count
        log.duration_ms = int((time.monotonic() - start) * 1000)
        log.save()
        return count
    except Exception as exc:
        log.status = "FAILED"
        log.error_message = str(exc)[:1000]
        log.duration_ms = int((time.monotonic() - start) * 1000)
        log.save()
        raise


def recompute_recommendations_for_job(job_id: str, notify: bool = True) -> int:
    with sqlite_write_guard():
        return _recompute_recommendations_for_job_impl(job_id, notify=notify)


def _recompute_recommendations_for_job_impl(job_id: str, notify: bool = True) -> int:
    start = time.monotonic()
    log = MatchingTaskLog.objects.create(
        trigger_type="JOB_PUBLISHED_OR_UPDATED", target_id=str(job_id), status="STARTED"
    )
    try:
        job = Job.objects.select_related("company").prefetch_related("skills").get(id=job_id)
        if job.status != Job.StatusChoices.PUBLISHED or job.is_deleted:
            JobRecommendation.objects.filter(job=job).delete()
            CandidateRecommendation.objects.filter(job=job).delete()
            log.status = "COMPLETED"
            log.processed_count = 0
            log.save()
            return 0

        # Score all active talent members for candidate-side JobRecommendation
        all_candidates = CandidateProfile.objects.select_related("user").filter(
            is_deleted=False, user__is_active=True
        )
        discoverable_ids = set(
            _discoverable_candidates_for_company(job.company).values_list("id", flat=True)
        )

        count = 0
        for cand in all_candidates:
            res = compute_smartmatch_pair(cand, job)
            jrec, created = JobRecommendation.objects.update_or_create(
                candidate=cand,
                job=job,
                defaults={
                    "model_version": res["model_version"],
                    "match_score": Decimal(str(res["match_score"])),
                    "required_skill_score": Decimal(str(res["required_skill_score"])),
                    "semantic_score": Decimal(str(res["semantic_score"])),
                    "experience_score": Decimal(str(res["experience_score"])),
                    "project_score": Decimal(str(res["project_score"])),
                    "preferred_skill_score": Decimal(str(res["preferred_skill_score"])),
                    "location_workmode_score": Decimal(str(res["location_workmode_score"])),
                    "matching_skills": res["matching_skills"],
                    "missing_skills": res["missing_skills"],
                    "preferred_skills_found": res["preferred_skills_found"],
                    "explanation_points": res["explanation_points"],
                    "explanation_summary": res["explanation_summary"],
                    "matched_from_projects": res["matched_from_projects"],
                    "matched_from_resume": res["matched_from_resume"],
                },
            )
            if notify:
                _notify_candidate_if_eligible(jrec)

            if cand.id in discoverable_ids:
                crec, _ = CandidateRecommendation.objects.update_or_create(
                    job=job,
                    candidate=cand,
                    defaults={
                        "company": job.company,
                        "model_version": res["model_version"],
                        "match_score": Decimal(str(res["match_score"])),
                        "required_skill_score": Decimal(str(res["required_skill_score"])),
                        "semantic_score": Decimal(str(res["semantic_score"])),
                        "experience_score": Decimal(str(res["experience_score"])),
                        "project_score": Decimal(str(res["project_score"])),
                        "preferred_skill_score": Decimal(str(res["preferred_skill_score"])),
                        "location_workmode_score": Decimal(str(res["location_workmode_score"])),
                        "matching_skills": res["matching_skills"],
                        "missing_skills": res["missing_skills"],
                        "explanation_points": res["explanation_points"],
                        "explanation_summary": res["explanation_summary"],
                    },
                )
                RecommendationHistory.objects.create(
                    user=job.recruiter or cand.user,
                    direction="RECRUITER_TO_CANDIDATE",
                    job=job,
                    candidate=cand,
                    match_score=crec.match_score,
                    event="CREATED" if created else "RECALCULATED",
                    details=crec.explanation_summary[:400],
                )
                if notify:
                    _notify_recruiters_if_eligible(crec)
            else:
                CandidateRecommendation.objects.filter(job=job, candidate=cand).delete()
            count += 1

        log.status = "COMPLETED"
        log.processed_count = count
        log.duration_ms = int((time.monotonic() - start) * 1000)
        log.save()
        return count
    except Exception as exc:
        log.status = "FAILED"
        log.error_message = str(exc)[:1000]
        log.duration_ms = int((time.monotonic() - start) * 1000)
        log.save()
        raise
