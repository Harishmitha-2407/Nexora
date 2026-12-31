import uuid
from django.db import transaction
from django.utils import timezone
from apps.audit.services import log_audit_event
from apps.common.exceptions import InvalidStateTransitionError
from apps.jobs.models import ApplicationQuestion, Job, JobSkill

ALLOWED_JOB_TRANSITIONS = {
    Job.StatusChoices.DRAFT: {Job.StatusChoices.PUBLISHED, Job.StatusChoices.ARCHIVED},
    Job.StatusChoices.PUBLISHED: {
        Job.StatusChoices.PAUSED,
        Job.StatusChoices.CLOSED,
        Job.StatusChoices.ARCHIVED,
    },
    Job.StatusChoices.PAUSED: {
        Job.StatusChoices.PUBLISHED,
        Job.StatusChoices.CLOSED,
        Job.StatusChoices.ARCHIVED,
    },
    Job.StatusChoices.CLOSED: {
        Job.StatusChoices.PUBLISHED,
        Job.StatusChoices.ARCHIVED,
    },
    Job.StatusChoices.ARCHIVED: {Job.StatusChoices.DRAFT},
}


@transaction.atomic
def transition_job_status(job: Job, target_status: str, actor) -> Job:
    if target_status not in ALLOWED_JOB_TRANSITIONS.get(job.status, set()):
        raise InvalidStateTransitionError(
            f"Cannot change job status from {job.status} to {target_status}."
        )
    prev_status = job.status
    job.status = target_status
    if target_status == Job.StatusChoices.PUBLISHED:
        if not job.published_at:
            job.published_at = timezone.now()
        job.closed_at = None
    elif target_status == Job.StatusChoices.CLOSED:
        job.closed_at = timezone.now()
    job.save(update_fields=["status", "published_at", "closed_at", "updated_at"])
    log_audit_event(
        action=f"JOB_{target_status}",
        module="jobs",
        record_id=job.id,
        user=actor,
        company_id=job.company_id,
        previous_values={"status": prev_status},
        new_values={"status": target_status},
    )
    from apps.smartmatch.tasks import recompute_job_smartmatches_task

    job_id = str(job.id)
    notify_flag = target_status == Job.StatusChoices.PUBLISHED
    transaction.on_commit(lambda: recompute_job_smartmatches_task.delay(job_id, notify=notify_flag))
    return job


@transaction.atomic
def duplicate_job(source_job: Job, actor) -> Job:
    new_job = Job.objects.create(
        company=source_job.company,
        department=source_job.department,
        recruiter=actor if actor.is_authenticated else source_job.recruiter,
        hiring_manager=source_job.hiring_manager,
        created_by=actor,
        title=f"{source_job.title} (Copy)",
        slug=f"{source_job.slug[:160]}-copy-{str(uuid.uuid4())[:6]}",
        description=source_job.description,
        responsibilities=source_job.responsibilities,
        education_requirements=source_job.education_requirements,
        min_experience=source_job.min_experience,
        max_experience=source_job.max_experience,
        employment_type=source_job.employment_type,
        work_mode=source_job.work_mode,
        salary_min=source_job.salary_min,
        salary_max=source_job.salary_max,
        currency=source_job.currency,
        location=source_job.location,
        openings_count=source_job.openings_count,
        application_deadline=source_job.application_deadline,
        status=Job.StatusChoices.DRAFT,
    )
    for sk in source_job.skills.all():
        JobSkill.objects.create(
            job=new_job, name=sk.name, canonical_name=sk.canonical_name, is_required=sk.is_required
        )
    for q in source_job.questions.all():
        ApplicationQuestion.objects.create(
            job=new_job,
            question_text=q.question_text,
            question_type=q.question_type,
            options=q.options,
            is_required=q.is_required,
            order=q.order,
        )
    log_audit_event(
        action="JOB_DUPLICATED",
        module="jobs",
        record_id=new_job.id,
        user=actor,
        company_id=new_job.company_id,
        new_values={"source_job_id": str(source_job.id), "title": new_job.title},
    )
    return new_job
