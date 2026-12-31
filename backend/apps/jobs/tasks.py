from celery import shared_task
from django.utils import timezone
from apps.jobs.models import Job


@shared_task(name="apps.jobs.tasks.expire_deadline_passed_jobs")
def expire_deadline_passed_jobs():
    today = timezone.localdate()
    updated = Job.objects.filter(
        status=Job.StatusChoices.PUBLISHED,
        application_deadline__lt=today,
    ).update(status=Job.StatusChoices.CLOSED, closed_at=timezone.now())
    return {"expired_jobs": updated}
