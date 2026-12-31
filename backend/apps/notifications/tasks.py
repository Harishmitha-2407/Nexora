from celery import shared_task
from django.conf import settings
from django.utils import timezone
from apps.notifications.models import EmailDeliveryLog
from apps.notifications.providers import send_email_via_provider


@shared_task(bind=True, name="apps.notifications.tasks.send_email_log_task", max_retries=3)
def send_email_log_task(self, log_id: str):
    log = EmailDeliveryLog.objects.get(id=log_id)
    log.attempts += 1
    try:
        send_email_via_provider(
            to_email=log.recipient_email,
            subject=log.subject,
            body_text=log.body_text,
            body_html=log.body_html,
        )
        log.status = EmailDeliveryLog.StatusChoices.SENT
        log.sent_at = timezone.now()
        log.error_message = ""
        log.save(update_fields=["status", "sent_at", "attempts", "error_message", "updated_at"])
        return {"status": "SENT"}
    except Exception as exc:
        will_retry = self.request.retries < self.max_retries and not settings.CELERY_TASK_ALWAYS_EAGER
        log.status = (
            EmailDeliveryLog.StatusChoices.RETRYING
            if will_retry
            else EmailDeliveryLog.StatusChoices.FAILED
        )
        log.error_message = str(exc)[:1000]
        log.save(update_fields=["status", "attempts", "error_message", "updated_at"])
        if will_retry:
            raise self.retry(exc=exc, countdown=30 * (self.request.retries + 1))
        return {"status": "FAILED", "error": log.error_message}
