from datetime import timedelta
from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone
from django.utils.dateparse import parse_date

from apps.ai_matching.models import CandidateJobMatch
from apps.applications.models import Application
from apps.candidates.models import CandidateProfile
from apps.companies.models import Company
from apps.interviews.models import Interview, InterviewFeedback
from apps.jobs.models import Job
from apps.offers.models import Offer


def build_recruitment_analytics(*, user, company=None, filters: dict | None = None) -> dict:
    filters = filters or {}
    is_platform = user.is_super_admin() and company is None

    jobs_qs = Job.objects.all() if is_platform else Job.objects.filter(company=company)
    apps_qs = Application.objects.all() if is_platform else Application.objects.filter(job__company=company)
    interviews_qs = (
        Interview.objects.all() if is_platform else Interview.objects.filter(application__job__company=company)
    )
    offers_qs = Offer.objects.all() if is_platform else Offer.objects.filter(application__job__company=company)
    feedback_qs = (
        InterviewFeedback.objects.all()
        if is_platform
        else InterviewFeedback.objects.filter(interview__application__job__company=company)
    )
    matches_qs = (
        CandidateJobMatch.objects.all() if is_platform else CandidateJobMatch.objects.filter(job__company=company)
    )

    # Apply optional filters
    date_from = parse_date(filters.get("date_from") or "")
    date_to = parse_date(filters.get("date_to") or "")
    job_id = filters.get("job_id")
    dept_id = filters.get("department_id")
    recruiter_id = filters.get("recruiter_id")

    if date_from:
        apps_qs = apps_qs.filter(applied_at__date__gte=date_from)
        interviews_qs = interviews_qs.filter(scheduled_start__date__gte=date_from)
        offers_qs = offers_qs.filter(created_at__date__gte=date_from)
    if date_to:
        apps_qs = apps_qs.filter(applied_at__date__lte=date_to)
        interviews_qs = interviews_qs.filter(scheduled_start__date__lte=date_to)
        offers_qs = offers_qs.filter(created_at__date__lte=date_to)
    if job_id:
        jobs_qs = jobs_qs.filter(id=job_id)
        apps_qs = apps_qs.filter(job_id=job_id)
        interviews_qs = interviews_qs.filter(application__job_id=job_id)
        offers_qs = offers_qs.filter(application__job_id=job_id)
        matches_qs = matches_qs.filter(job_id=job_id)
    if dept_id:
        jobs_qs = jobs_qs.filter(department_id=dept_id)
        apps_qs = apps_qs.filter(job__department_id=dept_id)
    if recruiter_id:
        jobs_qs = jobs_qs.filter(recruiter_id=recruiter_id)
        apps_qs = apps_qs.filter(assigned_recruiter_id=recruiter_id)

    S = Application.StatusChoices
    total_jobs = jobs_qs.count()
    active_jobs = jobs_qs.filter(status=Job.StatusChoices.PUBLISHED).count()
    draft_jobs = jobs_qs.filter(status=Job.StatusChoices.DRAFT).count()
    closed_jobs = jobs_qs.filter(status=Job.StatusChoices.CLOSED).count()

    total_candidates = (
        CandidateProfile.objects.count()
        if is_platform
        else apps_qs.values("candidate_id").distinct().count()
    )
    total_applications = apps_qs.count()
    new_applications = apps_qs.filter(status=S.APPLIED).count()
    shortlisted_candidates = apps_qs.filter(
        status__in=[S.SHORTLISTED, S.INTERVIEW_SCHEDULED, S.INTERVIEW_COMPLETED, S.SELECTED, S.OFFER_SENT, S.HIRED]
    ).count()
    interviews_scheduled = interviews_qs.filter(
        status__in=[Interview.StatusChoices.SCHEDULED, Interview.StatusChoices.CONFIRMED, Interview.StatusChoices.RESCHEDULED]
    ).count()
    offers_sent = offers_qs.filter(status__in=[Offer.StatusChoices.SENT, Offer.StatusChoices.ACCEPTED]).count()
    candidates_hired = apps_qs.filter(status=S.HIRED).count()
    rejected_applications = apps_qs.filter(status=S.REJECTED).count()

    # Conversion rates (precisely defined, bounded 0-100)
    shortlisting_ratio = round((shortlisted_candidates / total_applications) * 100, 2) if total_applications else 0.0
    interviewed_apps = apps_qs.filter(
        status__in=[S.INTERVIEW_SCHEDULED, S.INTERVIEW_COMPLETED, S.SELECTED, S.OFFER_SENT, S.HIRED]
    ).count()
    interview_conversion_rate = round((interviewed_apps / total_applications) * 100, 2) if total_applications else 0.0
    offers_accepted = offers_qs.filter(status=Offer.StatusChoices.ACCEPTED).count()
    offer_acceptance_rate = round((offers_accepted / offers_sent) * 100, 2) if offers_sent else 0.0
    hiring_success_rate = round((candidates_hired / total_applications) * 100, 2) if total_applications else 0.0

    # Average time to hire & time to fill
    hired_apps = apps_qs.filter(status=S.HIRED, hired_at__isnull=False)
    avg_hire_delta = hired_apps.annotate(
        duration=ExpressionWrapper(F("hired_at") - F("applied_at"), output_field=DurationField())
    ).aggregate(avg=Avg("duration"))["avg"]
    avg_time_to_hire_days = round(avg_hire_delta.total_seconds() / 86400, 1) if avg_hire_delta else 0.0

    avg_fill_delta = hired_apps.filter(job__published_at__isnull=False).annotate(
        duration=ExpressionWrapper(F("hired_at") - F("job__published_at"), output_field=DurationField())
    ).aggregate(avg=Avg("duration"))["avg"]
    avg_time_to_fill_days = round(avg_fill_delta.total_seconds() / 86400, 1) if avg_fill_delta else 0.0

    # Charts
    apps_over_time = [
        {"date": row["day"].isoformat(), "count": row["count"]}
        for row in apps_qs.annotate(day=TruncDate("applied_at"))
        .values("day")
        .annotate(count=Count("id"))
        .order_by("day")
    ]

    funnel = [
        {"stage": "Applied", "count": total_applications},
        {"stage": "Under Review / Screening", "count": apps_qs.filter(status__in=[S.UNDER_REVIEW, S.SCREENING, S.SHORTLISTED, S.INTERVIEW_SCHEDULED, S.INTERVIEW_COMPLETED, S.SELECTED, S.OFFER_SENT, S.HIRED]).count()},
        {"stage": "Shortlisted", "count": shortlisted_candidates},
        {"stage": "Interview", "count": interviewed_apps},
        {"stage": "Offer Sent", "count": apps_qs.filter(status__in=[S.OFFER_SENT, S.HIRED]).count()},
        {"stage": "Hired", "count": candidates_hired},
    ]

    job_wise_apps = [
        {"job_title": row["job__title"], "applications": row["applications"], "hired": row["hired"]}
        for row in apps_qs.values("job__title")
        .annotate(
            applications=Count("id"),
            hired=Count("id", filter=Q(status=S.HIRED)),
        )
        .order_by("-applications")[:10]
    ]

    dept_wise_hiring = [
        {
            "department": row["job__department__name"] or "Unassigned",
            "applications": row["applications"],
            "hired": row["hired"],
        }
        for row in apps_qs.values("job__department__name")
        .annotate(applications=Count("id"), hired=Count("id", filter=Q(status=S.HIRED)))
        .order_by("-applications")
    ]

    source_wise = [
        {"source": row["source"], "count": row["count"]}
        for row in apps_qs.values("source").annotate(count=Count("id")).order_by("-count")
    ]

    interview_outcomes = [
        {"recommendation": row["recommendation"], "count": row["count"]}
        for row in feedback_qs.values("recommendation").annotate(count=Count("id")).order_by("-count")
    ]

    monthly_hiring = [
        {"month": row["month"].strftime("%Y-%m"), "hired": row["count"]}
        for row in hired_apps.annotate(month=TruncMonth("hired_at"))
        .values("month")
        .annotate(count=Count("id"))
        .order_by("month")
    ]

    job_status_dist = [
        {"status": row["status"], "count": row["count"]}
        for row in jobs_qs.values("status").annotate(count=Count("id")).order_by("status")
    ]

    recruiter_perf = [
        {
            "recruiter": row["assigned_recruiter__full_name"] or "Unassigned",
            "applications": row["applications"],
            "shortlisted": row["shortlisted"],
            "hired": row["hired"],
        }
        for row in apps_qs.values("assigned_recruiter__full_name")
        .annotate(
            applications=Count("id"),
            shortlisted=Count("id", filter=Q(status=S.SHORTLISTED)),
            hired=Count("id", filter=Q(status=S.HIRED)),
        )
        .order_by("-applications")[:10]
    ]

    # Operational widgets
    recent_applications = [
        {
            "id": str(a.id),
            "candidate_name": a.candidate.full_name,
            "job_title": a.job.title,
            "status": a.status,
            "applied_at": a.applied_at.isoformat(),
        }
        for a in apps_qs.select_related("candidate", "job").order_by("-applied_at")[:6]
    ]

    now = timezone.now()
    upcoming_interviews = [
        {
            "id": str(iv.id),
            "candidate_name": iv.application.candidate.full_name,
            "job_title": iv.application.job.title,
            "interview_type": iv.interview_type,
            "scheduled_start": iv.scheduled_start.isoformat(),
            "status": iv.status,
        }
        for iv in interviews_qs.select_related("application__candidate", "application__job")
        .filter(
            scheduled_start__gte=now,
            status__in=[Interview.StatusChoices.SCHEDULED, Interview.StatusChoices.CONFIRMED, Interview.StatusChoices.RESCHEDULED],
        )
        .order_by("scheduled_start")[:6]
    ]

    top_matching = [
        {
            "id": str(m.id),
            "candidate_id": str(m.candidate_id),
            "candidate_name": m.candidate.full_name,
            "job_id": str(m.job_id),
            "job_title": m.job.title,
            "overall_score": float(m.effective_score),
        }
        for m in matches_qs.select_related("candidate", "job").order_by("-overall_score")[:6]
    ]

    soon = timezone.localdate() + timedelta(days=7)
    jobs_attention = [
        {
            "id": str(j.id),
            "title": j.title,
            "applications_count": j.app_count,
            "application_deadline": j.application_deadline.isoformat() if j.application_deadline else None,
        }
        for j in jobs_qs.filter(status=Job.StatusChoices.PUBLISHED)
        .annotate(app_count=Count("applications"))
        .filter(Q(app_count=0) | Q(application_deadline__lte=soon))[:6]
    ]

    pending_actions = {
        "unreviewed_applications": new_applications,
        "offers_pending_approval": offers_qs.filter(status=Offer.StatusChoices.PENDING_APPROVAL).count(),
        "interviews_missing_feedback": interviews_qs.filter(status=Interview.StatusChoices.COMPLETED)
        .annotate(fb_count=Count("feedback_entries"))
        .filter(fb_count=0)
        .count(),
    }

    platform_summary = None
    if is_platform:
        platform_summary = {
            "total_companies": Company.objects.count(),
            "active_companies": Company.objects.filter(is_active=True).count(),
        }

    return {
        "kpis": {
            "total_jobs": total_jobs,
            "active_jobs": active_jobs,
            "draft_jobs": draft_jobs,
            "closed_jobs": closed_jobs,
            "total_candidates": total_candidates,
            "total_applications": total_applications,
            "new_applications": new_applications,
            "shortlisted_candidates": shortlisted_candidates,
            "interviews_scheduled": interviews_scheduled,
            "offers_sent": offers_sent,
            "candidates_hired": candidates_hired,
            "rejected_applications": rejected_applications,
        },
        "rates": {
            "shortlisting_ratio": shortlisting_ratio,
            "interview_conversion_rate": interview_conversion_rate,
            "offer_acceptance_rate": offer_acceptance_rate,
            "hiring_success_rate": hiring_success_rate,
            "average_time_to_hire_days": avg_time_to_hire_days,
            "average_time_to_fill_days": avg_time_to_fill_days,
        },
        "charts": {
            "applications_over_time": apps_over_time,
            "recruitment_funnel": funnel,
            "job_wise_applications": job_wise_apps,
            "department_wise_hiring": dept_wise_hiring,
            "source_wise_candidates": source_wise,
            "interview_outcomes": interview_outcomes,
            "monthly_hiring_trends": monthly_hiring,
            "job_status_distribution": job_status_dist,
            "recruiter_performance": recruiter_perf,
        },
        "widgets": {
            "recent_applications": recent_applications,
            "upcoming_interviews": upcoming_interviews,
            "top_matching_candidates": top_matching,
            "jobs_requiring_attention": jobs_attention,
            "pending_recruiter_actions": pending_actions,
        },
        "platform_summary": platform_summary,
    }
