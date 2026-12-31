from decimal import Decimal
from django.db import transaction
from apps.accounts.models import User
from apps.applications.models import Application
from apps.applications.services import transition_application_status
from apps.applications.state_machine import validate_application_transition
from apps.audit.services import log_audit_event
from apps.common.exceptions import BusinessLogicError, ConflictError
from apps.interviews.models import Interview, InterviewerAssignment, InterviewFeedback

ACTIVE_INTERVIEW_STATUSES = {
    Interview.StatusChoices.SCHEDULED,
    Interview.StatusChoices.CONFIRMED,
    Interview.StatusChoices.RESCHEDULED,
}


def check_interviewer_conflicts(
    interviewer_ids: list, start_dt, end_dt, exclude_interview_id=None
) -> None:
    if start_dt >= end_dt:
        raise BusinessLogicError("Interview end time must be after start time.")
    qs = InterviewerAssignment.objects.select_related("interview", "interviewer").filter(
        interviewer_id__in=interviewer_ids,
        interview__is_deleted=False,
        interview__status__in=ACTIVE_INTERVIEW_STATUSES,
        interview__scheduled_start__lt=end_dt,
        interview__scheduled_end__gt=start_dt,
    )
    if exclude_interview_id:
        qs = qs.exclude(interview_id=exclude_interview_id)
    conflict = qs.first()
    if conflict:
        raise ConflictError(
            f"Interviewer {conflict.interviewer.full_name} already has a conflicting interview "
            f"from {conflict.interview.scheduled_start.isoformat()} to {conflict.interview.scheduled_end.isoformat()}."
        )


@transaction.atomic
def schedule_interview(
    *,
    application: Application,
    interviewer_ids: list,
    scheduled_start,
    scheduled_end,
    actor,
    interview_type: str = Interview.TypeChoices.TECHNICAL,
    mode: str = Interview.ModeChoices.VIDEO,
    timezone_name: str = "UTC",
    meeting_link: str = "",
    location: str = "",
    instructions: str = "",
) -> Interview:
    company_id = application.job.company_id
    valid_interviewers = list(
        User.objects.filter(
            id__in=interviewer_ids,
            company_memberships__company_id=company_id,
            company_memberships__is_active=True,
            is_active=True,
        ).distinct()
    )
    if not valid_interviewers:
        raise BusinessLogicError("At least one active company interviewer must be assigned.")

    check_interviewer_conflicts([u.id for u in valid_interviewers], scheduled_start, scheduled_end)

    interview = Interview.objects.create(
        application=application,
        created_by=actor,
        interview_type=interview_type,
        mode=mode,
        status=Interview.StatusChoices.SCHEDULED,
        scheduled_start=scheduled_start,
        scheduled_end=scheduled_end,
        timezone_name=timezone_name,
        meeting_link=meeting_link,
        location=location,
        instructions=instructions,
    )
    for idx, interviewer in enumerate(valid_interviewers):
        InterviewerAssignment.objects.create(
            interview=interview, interviewer=interviewer, is_lead=(idx == 0)
        )

    if validate_application_transition(
        application.status, Application.StatusChoices.INTERVIEW_SCHEDULED
    ):
        transition_application_status(
            application_id=application.id,
            target_status=Application.StatusChoices.INTERVIEW_SCHEDULED,
            actor=actor,
            comment=f"{interview.get_interview_type_display()} scheduled.",
        )

    log_audit_event(
        action="INTERVIEW_SCHEDULED",
        module="interviews",
        record_id=interview.id,
        user=actor,
        company_id=company_id,
        new_values={
            "application_id": str(application.id),
            "scheduled_start": scheduled_start.isoformat(),
        },
    )

    from apps.notifications.services import notify_interview_scheduled

    transaction.on_commit(lambda: notify_interview_scheduled(str(interview.id)))
    return interview


@transaction.atomic
def reschedule_interview(
    *, interview: Interview, scheduled_start, scheduled_end, actor, meeting_link: str | None = None, location: str | None = None
) -> Interview:
    if interview.status in {Interview.StatusChoices.CANCELLED, Interview.StatusChoices.COMPLETED}:
        raise BusinessLogicError("Cannot reschedule a completed or cancelled interview.")
    interviewer_ids = list(interview.assignments.values_list("interviewer_id", flat=True))
    check_interviewer_conflicts(
        interviewer_ids, scheduled_start, scheduled_end, exclude_interview_id=interview.id
    )
    prev_start = interview.scheduled_start.isoformat()
    interview.scheduled_start = scheduled_start
    interview.scheduled_end = scheduled_end
    interview.status = Interview.StatusChoices.RESCHEDULED
    interview.reminder_sent = False
    if meeting_link is not None:
        interview.meeting_link = meeting_link
    if location is not None:
        interview.location = location
    interview.save()
    log_audit_event(
        action="INTERVIEW_RESCHEDULED",
        module="interviews",
        record_id=interview.id,
        user=actor,
        company_id=interview.application.job.company_id,
        previous_values={"scheduled_start": prev_start},
        new_values={"scheduled_start": scheduled_start.isoformat()},
    )

    from apps.notifications.services import notify_interview_updated

    transaction.on_commit(lambda: notify_interview_updated(str(interview.id), "RESCHEDULED"))
    return interview


@transaction.atomic
def submit_interview_feedback(*, interview: Interview, interviewer: User, data: dict) -> InterviewFeedback:
    ratings = [
        data["technical_rating"],
        data["problem_solving_rating"],
        data["communication_rating"],
        data["experience_rating"],
        data["role_competency_rating"],
    ]
    overall = (Decimal(sum(ratings)) / Decimal(len(ratings))).quantize(Decimal("0.01"))
    feedback, created = InterviewFeedback.objects.update_or_create(
        interview=interview,
        interviewer=interviewer,
        defaults={
            "technical_rating": data["technical_rating"],
            "problem_solving_rating": data["problem_solving_rating"],
            "communication_rating": data["communication_rating"],
            "experience_rating": data["experience_rating"],
            "role_competency_rating": data["role_competency_rating"],
            "overall_rating": overall,
            "strengths": data.get("strengths", ""),
            "areas_for_improvement": data.get("areas_for_improvement", ""),
            "comments": data.get("comments", ""),
            "recommendation": data["recommendation"],
        },
    )
    log_audit_event(
        action="INTERVIEW_FEEDBACK_SUBMITTED" if created else "INTERVIEW_FEEDBACK_UPDATED",
        module="interviews",
        record_id=feedback.id,
        user=interviewer,
        company_id=interview.application.job.company_id,
        new_values={"recommendation": feedback.recommendation, "overall_rating": float(overall)},
    )
    return feedback
