from datetime import date, timedelta
from django.db import transaction
from django.utils import timezone

from apps.career_ai.models import BrainGameAttempt, BrainGameStreak
from apps.notifications.models import Notification
from apps.notifications.services import dispatch_notification_event


def compute_user_streak_metrics(user, reference_date: date | None = None) -> dict:
    """
    Compute real daily Brain Games streak metrics from PostgreSQL/SQLite attempt history,
    persist them on BrainGameStreak, and return rich stats for the UI and reminders.
    """
    today = reference_date or timezone.localdate()
    attempts = list(
        BrainGameAttempt.objects.filter(user=user)
        .values_list("created_at", "score")
        .order_by("created_at")
    )

    daily_stats: dict[date, dict[str, int]] = {}
    for created_at, score in attempts:
        d = timezone.localtime(created_at).date() if timezone.is_aware(created_at) else created_at.date()
        bucket = daily_stats.setdefault(d, {"attempts": 0, "points": 0})
        bucket["attempts"] += 1
        bucket["points"] += int(score or 0)

    played_dates = sorted(daily_stats.keys())
    played_today = today in daily_stats
    last_played_date = played_dates[-1] if played_dates else None
    days_since_last_play = (today - last_played_date).days if last_played_date else None

    # Compute current streak (consecutive days ending today, OR ending yesterday as savable)
    current_streak = 0
    cursor = today if played_today else today - timedelta(days=1)
    while cursor in daily_stats:
        current_streak += 1
        cursor -= timedelta(days=1)

    # Compute all-time longest consecutive day run
    longest_streak = 0
    run = 0
    prev_day: date | None = None
    for d in played_dates:
        if prev_day is not None and (d - prev_day).days == 1:
            run += 1
        else:
            run = 1
        if run > longest_streak:
            longest_streak = run
        prev_day = d

    with transaction.atomic():
        streak_obj, _ = BrainGameStreak.objects.get_or_create(user=user)
        longest_streak = max(longest_streak, current_streak)
        streak_obj.current_streak = current_streak
        streak_obj.longest_streak = longest_streak
        streak_obj.total_days_played = len(played_dates)
        streak_obj.last_played_date = last_played_date
        streak_obj.save(
            update_fields=[
                "current_streak",
                "longest_streak",
                "total_days_played",
                "last_played_date",
                "updated_at",
            ]
        )

    # Build 7-day rolling calendar strip (6 days ago -> today)
    weekly_activity = []
    for offset in range(6, -1, -1):
        d = today - timedelta(days=offset)
        info = daily_stats.get(d)
        weekly_activity.append(
            {
                "date": d.isoformat(),
                "day_label": d.strftime("%a"),
                "is_today": d == today,
                "played": bool(info),
                "attempts": info["attempts"] if info else 0,
                "points": info["points"] if info else 0,
            }
        )

    streak_at_risk = bool(last_played_date is not None and not played_today and days_since_last_play == 1)
    missed_day = bool(last_played_date is not None and not played_today and (days_since_last_play or 0) >= 1)

    return {
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_days_played": len(played_dates),
        "played_today": played_today,
        "streak_at_risk": streak_at_risk,
        "missed_day": missed_day,
        "days_since_last_play": days_since_last_play,
        "last_played_date": last_played_date.isoformat() if last_played_date else None,
        "weekly_activity": weekly_activity,
    }


def check_and_notify_missed_brain_game_day(user, reference_date: date | None = None) -> bool:
    """
    If a user who has played Brain Games previously has NOT played today (>= 1 calendar day gap),
    send an idempotent reminder notification (In-App + configured Email/SMS channels) once per day.
    Returns True if a new notification event was dispatched, False otherwise.
    """
    if not user or not getattr(user, "is_active", False):
        return False

    today = reference_date or timezone.localdate()
    metrics = compute_user_streak_metrics(user, reference_date=today)

    if metrics["last_played_date"] is None or metrics["played_today"]:
        return False

    days_gap = metrics["days_since_last_play"] or 0
    if days_gap < 1:
        return False

    streak_obj, _ = BrainGameStreak.objects.get_or_create(user=user)
    if streak_obj.last_reminder_sent_date == today:
        return False

    current_streak = metrics["current_streak"]
    if days_gap == 1 and current_streak > 0:
        title = f"Keep your {current_streak}-day Brain Games streak alive!"
        message = (
            f"You haven't played a NEXORA Brain Game today. Complete a quick 60-second round "
            f"before midnight to extend your {current_streak}-day streak!"
        )
    else:
        title = "Brain Games Daily Streak Reminder"
        message = (
            f"You missed playing Brain Games for {days_gap} day(s). Jump back into Memory Grid, "
            f"Code Breaker, or Speed Blitz today to start a fresh streak and boost your leaderboard rank!"
        )

    idem_key = f"brain_game_streak_miss:{user.id}:{today.isoformat()}"
    dispatch_notification_event(
        user=user,
        event_key="CAREER_AI",
        category=Notification.CategoryChoices.AI_MATCH,
        title=title,
        message=message,
        idempotency_key=idem_key,
        payload={
            "action_url": "/candidate/games",
            "days_since_last_play": days_gap,
            "current_streak": current_streak,
        },
    )
    streak_obj.last_reminder_sent_date = today
    streak_obj.save(update_fields=["last_reminder_sent_date", "updated_at"])
    return True
