from celery import shared_task
from django.utils import timezone
from apps.offers.models import Offer


@shared_task(name="apps.offers.tasks.expire_pending_offers")
def expire_pending_offers():
    today = timezone.localdate()
    updated = Offer.objects.filter(
        status=Offer.StatusChoices.SENT,
        expiry_date__lt=today,
    ).update(status=Offer.StatusChoices.EXPIRED)
    return {"expired_offers": updated}
