from celery import shared_task
from django.contrib.auth import get_user_model

from apps.career_ai.models import BrainGameAttempt
from apps.career_ai.streak_service import check_and_notify_missed_brain_game_day

User = get_user_model()


@shared_task(name="apps.career_ai.tasks.send_missed_brain_game_streak_reminders")
def send_missed_brain_game_streak_reminders():
    """
    Notify active Brain Game players who haven't played a round today (missed >= 1 day).
    Idempotent per user per calendar day.
    """
    user_ids = BrainGameAttempt.objects.values_list("user_id", flat=True).distinct()
    sent_count = 0
    for user in User.objects.filter(id__in=user_ids, is_active=True):
        if check_and_notify_missed_brain_game_day(user):
            sent_count += 1
    return {"reminders_dispatched": sent_count}
