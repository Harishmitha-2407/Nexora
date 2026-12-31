from celery import shared_task
from django.utils import timezone
from apps.accounts.models import AccountDeletionRequest, UserSession
from apps.audit.services import log_audit_event


@shared_task(name="apps.accounts.tasks.enforce_data_retention_policies")
def enforce_data_retention_policies():
    """Process due account deletion requests and purge expired sessions."""
    now = timezone.now()
    expired_sessions, _ = UserSession.objects.filter(expires_at__lt=now, is_active=True).update(
        is_active=False, revoked_at=now
    ), None

    due_requests = AccountDeletionRequest.objects.select_related("user").filter(
        status=AccountDeletionRequest.StatusChoices.PENDING,
        scheduled_for__lte=now,
    )
    processed = 0
    for req in due_requests:
        user = req.user
        user.is_active = False
        user.email = f"deleted-{user.id}@anonymized.local"
        user.full_name = "Deleted User"
        user.phone = ""
        user.set_unusable_password()
        user.save()
        req.status = AccountDeletionRequest.StatusChoices.COMPLETED
        req.processed_at = now
        req.save(update_fields=["status", "processed_at", "updated_at"])
        log_audit_event(
            action="ACCOUNT_ANONYMIZED",
            module="accounts",
            record_id=user.id,
        )
        processed += 1

    return {"expired_sessions_closed": expired_sessions, "accounts_anonymized": processed}
