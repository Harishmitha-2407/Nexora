import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

app = Celery("smart_ats")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "expire-closed-jobs-hourly": {
        "task": "apps.jobs.tasks.expire_deadline_passed_jobs",
        "schedule": crontab(minute=0),
    },
    "expire-offers-hourly": {
        "task": "apps.offers.tasks.expire_pending_offers",
        "schedule": crontab(minute=15),
    },
    "send-interview-reminders-every-15-min": {
        "task": "apps.interviews.tasks.send_upcoming_interview_reminders",
        "schedule": crontab(minute="*/15"),
    },
    "cleanup-expired-retention-data-daily": {
        "task": "apps.accounts.tasks.enforce_data_retention_policies",
        "schedule": crontab(hour=2, minute=30),
    },
    "send-brain-game-streak-reminders-daily": {
        "task": "apps.career_ai.tasks.send_missed_brain_game_streak_reminders",
        "schedule": crontab(hour=18, minute=0),
    },
}
