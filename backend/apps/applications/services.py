from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from apps.applications.models import Application, ApplicationAnswer, ApplicationStatusHistory
from apps.applications.state_machine import validate_application_transition
from apps.audit.services import log_audit_event
from apps.common.exceptions import ConflictError, InvalidStateTransitionError
from apps.companies.models import CompanySettings
from apps.jobs.models import ApplicationQuestion, Job
from apps.resumes.models import Resume


@transaction.atomic
def submit_application(
    *,
    candidate,
    job: Job,
    resume: Resume | None = None,
    cover_letter: str = "",
    source: str = Application.SourceChoices.PORTAL,
    answers_data: list[dict] | None = None,
) -> Application:
    if job.status != Job.StatusChoices.PUBLISHED:
        raise InvalidStateTransitionError("Applications can only be submitted to published jobs.")
    if job.application_deadline and job.application_deadline < timezone.localdate():
        raise InvalidStateTransitionError("The application deadline for this job has passed.")

    # Duplicate check respecting company reapplication policy
    settings_obj, _ = CompanySettings.objects.get_or_create(company=job.company)
    existing = Application.objects.filter(candidate=candidate, job=job).order_by("-applied_at").first()
    if existing:
        if existing.status not in {
            Application.StatusChoices.REJECTED,
            Application.StatusChoices.WITHDRAWN,
        }:
            raise ConflictError("You have already applied for this job.")
        if not settings_obj.allow_reapplication:
            raise ConflictError("Reapplication is not permitted for this company.")
        cooldown_until = existing.applied_at + timedelta(days=settings_obj.reapplication_cooldown_days)
        if timezone.now() < cooldown_until:
            raise ConflictError("Reapplication cooldown period has not elapsed yet.")

    if resume is None:
        resume = (
            candidate.resumes.filter(is_deleted=False, is_primary=True).first()
            or candidate.resumes.filter(is_deleted=False).first()
        )
    elif resume.candidate_id != candidate.id:
        raise InvalidStateTransitionError("Selected resume does not belong to you.")

    # Validate required screening questions
    required_questions = {
        str(q.id): q for q in ApplicationQuestion.objects.filter(job=job, is_required=True)
    }
    provided_map = {str(a["question"]): a.get("answer_text", "") for a in (answers_data or [])}
    for q_id, q_obj in required_questions.items():
        if not str(provided_map.get(q_id, "")).strip():
            raise InvalidStateTransitionError(
                f"Required screening question not answered: '{q_obj.question_text}'"
            )

    app = Application.objects.create(
        candidate=candidate,
        job=job,
        resume=resume,
        assigned_recruiter=job.recruiter,
        cover_letter=cover_letter,
        source=source,
        status=Application.StatusChoices.APPLIED,
    )
    ApplicationStatusHistory.objects.create(
        application=app,
        from_status="",
        to_status=Application.StatusChoices.APPLIED,
        changed_by=candidate.user,
        comment="Application submitted.",
    )
    for item in answers_data or []:
        q_obj = ApplicationQuestion.objects.filter(id=item["question"], job=job).first()
        if q_obj:
            ApplicationAnswer.objects.create(
                application=app, question=q_obj, answer_text=item.get("answer_text", "")
            )

    log_audit_event(
        action="APPLICATION_SUBMITTED",
        module="applications",
        record_id=app.id,
        user=candidate.user,
        company_id=job.company_id,
        new_values={"job_id": str(job.id), "status": app.status},
    )

    from apps.ai_matching.tasks import compute_application_match_task
    from apps.notifications.services import notify_application_submitted

    resume_id_str = str(resume.id) if resume else None
    transaction.on_commit(
        lambda: compute_application_match_task.delay(str(job.id), str(candidate.id), resume_id_str)
    )
    transaction.on_commit(lambda: notify_application_submitted(str(app.id)))
    return app


@transaction.atomic
def transition_application_status(
    *,
    application_id,
    target_status: str,
    actor,
    comment: str = "",
    rejection_reason: str = "",
) -> Application:
    app = Application.objects.select_for_update().select_related("job", "candidate").get(
        id=application_id
    )
    if target_status == app.status:
        return app
    if not validate_application_transition(app.status, target_status):
        raise InvalidStateTransitionError(
            f"Transition from {app.status} to {target_status} is not permitted."
        )

    prev_status = app.status
    app.status = target_status
    now = timezone.now()
    if target_status == Application.StatusChoices.HIRED:
        app.hired_at = now
    elif target_status == Application.StatusChoices.REJECTED:
        app.rejected_at = now
        if rejection_reason:
            app.rejection_reason = rejection_reason
    elif target_status == Application.StatusChoices.WITHDRAWN:
        app.withdrawn_at = now
    app.save()

    ApplicationStatusHistory.objects.create(
        application=app,
        from_status=prev_status,
        to_status=target_status,
        changed_by=actor,
        comment=comment or f"Status moved to {target_status}.",
    )
    log_audit_event(
        action="APPLICATION_STATUS_CHANGED",
        module="applications",
        record_id=app.id,
        user=actor,
        company_id=app.job.company_id,
        previous_values={"status": prev_status},
        new_values={"status": target_status, "comment": comment},
    )

    from apps.notifications.services import notify_application_status_changed

    transaction.on_commit(lambda: notify_application_status_changed(str(app.id), target_status))
    return app
