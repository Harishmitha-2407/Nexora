from datetime import timedelta
from celery import shared_task
from django.utils import timezone
from apps.interviews.models import Interview
from apps.notifications.services import notify_interview_reminder


@shared_task(name="apps.interviews.tasks.send_upcoming_interview_reminders")
def send_upcoming_interview_reminders():
    now = timezone.now()
    window_end = now + timedelta(hours=24)
    upcoming = Interview.objects.filter(
        status__in=[
            Interview.StatusChoices.SCHEDULED,
            Interview.StatusChoices.CONFIRMED,
            Interview.StatusChoices.RESCHEDULED,
        ],
        reminder_sent=False,
        scheduled_start__gte=now,
        scheduled_start__lte=window_end,
    )
    count = 0
    for iv in upcoming:
        notify_interview_reminder(str(iv.id))
        iv.reminder_sent = True
        iv.save(update_fields=["reminder_sent", "updated_at"])
        count += 1
    return {"reminders_sent": count}
