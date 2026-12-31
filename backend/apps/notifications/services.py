from django.conf import settings
from django.template import Context, Template
from apps.accounts.models import User
from apps.notifications.models import (
    EmailDeliveryLog,
    EmailTemplate,
    Notification,
    NotificationPreference,
)

DEFAULT_TEMPLATES = {
    "VERIFICATION": {
        "subject": "Verify your SmartATS account",
        "body_text": "Hello {{ full_name }},\n\nVerify your email at: {{ verify_url }}\n",
    },
    "PASSWORD_RESET": {
        "subject": "Reset your SmartATS password",
        "body_text": "Hello {{ full_name }},\n\nReset your password at: {{ reset_url }}\n",
    },
    "APPLICATION_CONFIRMATION": {
        "subject": "Application received for {{ job_title }} at {{ company_name }}",
        "body_text": "Hello {{ full_name }},\n\nYour application for {{ job_title }} at {{ company_name }} has been received.",
    },
    "APPLICATION_STATUS_UPDATE": {
        "subject": "Update on your application for {{ job_title }}",
        "body_text": "Hello {{ full_name }},\n\nYour application status for {{ job_title }} at {{ company_name }} is now: {{ status }}.",
    },
    "INTERVIEW_INVITATION": {
        "subject": "Interview Scheduled: {{ job_title }} at {{ company_name }}",
        "body_text": "Hello {{ full_name }},\n\nAn interview ({{ interview_type }}) is scheduled for {{ scheduled_start }}.\nMode: {{ mode }}\nLocation/Link: {{ meeting_info }}",
    },
    "INTERVIEW_REMINDER": {
        "subject": "Reminder: Upcoming Interview for {{ job_title }}",
        "body_text": "Hello {{ full_name }},\n\nReminder: Your interview for {{ job_title }} starts at {{ scheduled_start }}.",
    },
    "INTERVIEW_UPDATED": {
        "subject": "Interview {{ action }}: {{ job_title }}",
        "body_text": "Hello {{ full_name }},\n\nYour interview for {{ job_title }} has been {{ action }} (Time: {{ scheduled_start }}).",
    },
    "OFFER_NOTIFICATION": {
        "subject": "Employment Offer from {{ company_name }} — {{ job_title }}",
        "body_text": "Hello {{ full_name }},\n\nCongratulations! {{ company_name }} has sent you an employment offer for {{ job_title }}. Please log in to your candidate portal to review and respond.",
    },
}


def _render_template(template_key: str, context_data: dict, company=None) -> tuple[str, str, str]:
    tpl = None
    if company:
        tpl = EmailTemplate.objects.filter(
            company=company, template_key=template_key, is_active=True
        ).first()
    if not tpl:
        tpl = EmailTemplate.objects.filter(
            company__isnull=True, template_key=template_key, is_active=True
        ).first()

    if tpl:
        subj_tpl, text_tpl, html_tpl = tpl.subject, tpl.body_text, tpl.body_html
    else:
        fallback = DEFAULT_TEMPLATES.get(
            template_key, {"subject": "SmartATS Notification", "body_text": "{{ message }}"}
        )
        subj_tpl, text_tpl, html_tpl = fallback["subject"], fallback["body_text"], ""

    ctx = Context(context_data)
    subject = Template(subj_tpl).render(ctx).strip()
    body_text = Template(text_tpl).render(ctx)
    body_html = Template(html_tpl).render(ctx) if html_tpl else ""
    return subject, body_text, body_html


def create_in_app_notification(
    *,
    user: User,
    category: str,
    title: str,
    message: str,
    related_model: str = "",
    related_id: str = "",
) -> Notification | None:
    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    if not prefs.in_app_enabled:
        return None
    return Notification.objects.create(
        user=user,
        category=category,
        title=title[:200],
        message=message,
        related_model=related_model,
        related_id=str(related_id),
    )


def queue_templated_email(
    *,
    user: User | None,
    recipient_email: str,
    template_key: str,
    context_data: dict,
    company=None,
) -> EmailDeliveryLog:
    subject, body_text, body_html = _render_template(template_key, context_data, company=company)
    log = EmailDeliveryLog.objects.create(
        user=user,
        company_id=getattr(company, "id", None),
        recipient_email=recipient_email,
        template_key=template_key,
        subject=subject[:255],
        body_text=body_text,
        body_html=body_html,
        status=EmailDeliveryLog.StatusChoices.PENDING,
    )
    from apps.notifications.tasks import send_email_log_task

    send_email_log_task.delay(str(log.id))
    return log


def queue_verification_email(user_id, token_str: str):
    user = User.objects.filter(id=user_id).first()
    if not user:
        return
    verify_url = f"{settings.FRONTEND_BASE_URL}/verify-email?token={token_str}"
    queue_templated_email(
        user=user,
        recipient_email=user.email,
        template_key="VERIFICATION",
        context_data={"full_name": user.full_name, "verify_url": verify_url},
    )


def queue_password_reset_email(user_id, token_str: str):
    user = User.objects.filter(id=user_id).first()
    if not user:
        return
    reset_url = f"{settings.FRONTEND_BASE_URL}/reset-password?token={token_str}"
    queue_templated_email(
        user=user,
        recipient_email=user.email,
        template_key="PASSWORD_RESET",
        context_data={"full_name": user.full_name, "reset_url": reset_url},
    )


def notify_application_submitted(application_id: str):
    from apps.applications.models import Application

    app = Application.objects.select_related(
        "candidate__user", "job__company", "assigned_recruiter"
    ).filter(id=application_id).first()
    if not app:
        return
    cand_user = app.candidate.user
    create_in_app_notification(
        user=cand_user,
        category=Notification.CategoryChoices.APPLICATION,
        title=f"Application submitted: {app.job.title}",
        message=f"Your application for {app.job.title} at {app.job.company.name} was received.",
        related_model="Application",
        related_id=str(app.id),
    )
    if app.assigned_recruiter:
        create_in_app_notification(
            user=app.assigned_recruiter,
            category=Notification.CategoryChoices.APPLICATION,
            title=f"New application: {app.candidate.full_name}",
            message=f"{app.candidate.full_name} applied for {app.job.title}.",
            related_model="Application",
            related_id=str(app.id),
        )
    prefs, _ = NotificationPreference.objects.get_or_create(user=cand_user)
    if prefs.email_application_updates:
        queue_templated_email(
            user=cand_user,
            recipient_email=app.candidate.email,
            template_key="APPLICATION_CONFIRMATION",
            context_data={
                "full_name": app.candidate.full_name,
                "job_title": app.job.title,
                "company_name": app.job.company.name,
            },
            company=app.job.company,
        )


def notify_application_status_changed(application_id: str, new_status: str):
    from apps.applications.models import Application

    app = Application.objects.select_related("candidate__user", "job__company").filter(
        id=application_id
    ).first()
    if not app:
        return
    cand_user = app.candidate.user
    create_in_app_notification(
        user=cand_user,
        category=Notification.CategoryChoices.APPLICATION,
        title=f"Application update: {app.job.title}",
        message=f"Your application status changed to {app.get_status_display()}.",
        related_model="Application",
        related_id=str(app.id),
    )
    prefs, _ = NotificationPreference.objects.get_or_create(user=cand_user)
    if prefs.email_application_updates:
        queue_templated_email(
            user=cand_user,
            recipient_email=app.candidate.email,
            template_key="APPLICATION_STATUS_UPDATE",
            context_data={
                "full_name": app.candidate.full_name,
                "job_title": app.job.title,
                "company_name": app.job.company.name,
                "status": app.get_status_display(),
            },
            company=app.job.company,
        )


def notify_interview_scheduled(interview_id: str):
    from apps.interviews.models import Interview

    iv = (
        Interview.objects.select_related("application__candidate__user", "application__job__company")
        .prefetch_related("assignments__interviewer")
        .filter(id=interview_id)
        .first()
    )
    if not iv:
        return
    app = iv.application
    cand_user = app.candidate.user
    create_in_app_notification(
        user=cand_user,
        category=Notification.CategoryChoices.INTERVIEW,
        title=f"Interview scheduled for {app.job.title}",
        message=f"{iv.get_interview_type_display()} scheduled at {iv.scheduled_start.isoformat()}.",
        related_model="Interview",
        related_id=str(iv.id),
    )
    for assign in iv.assignments.all():
        create_in_app_notification(
            user=assign.interviewer,
            category=Notification.CategoryChoices.INTERVIEW,
            title=f"Assigned Interview: {app.candidate.full_name}",
            message=f"{iv.get_interview_type_display()} for {app.job.title} on {iv.scheduled_start.isoformat()}.",
            related_model="Interview",
            related_id=str(iv.id),
        )
    prefs, _ = NotificationPreference.objects.get_or_create(user=cand_user)
    if prefs.email_interview_updates:
        queue_templated_email(
            user=cand_user,
            recipient_email=app.candidate.email,
            template_key="INTERVIEW_INVITATION",
            context_data={
                "full_name": app.candidate.full_name,
                "job_title": app.job.title,
                "company_name": app.job.company.name,
                "interview_type": iv.get_interview_type_display(),
                "scheduled_start": iv.scheduled_start.isoformat(),
                "mode": iv.get_mode_display(),
                "meeting_info": iv.meeting_link or iv.location or "Details in portal",
            },
            company=app.job.company,
        )


def notify_interview_updated(interview_id: str, action: str):
    from apps.interviews.models import Interview

    iv = Interview.objects.select_related("application__candidate__user", "application__job__company").filter(
        id=interview_id
    ).first()
    if not iv:
        return
    cand_user = iv.application.candidate.user
    create_in_app_notification(
        user=cand_user,
        category=Notification.CategoryChoices.INTERVIEW,
        title=f"Interview {action.lower()}: {iv.application.job.title}",
        message=f"Your interview has been {action.lower()}.",
        related_model="Interview",
        related_id=str(iv.id),
    )
    queue_templated_email(
        user=cand_user,
        recipient_email=iv.application.candidate.email,
        template_key="INTERVIEW_UPDATED",
        context_data={
            "full_name": iv.application.candidate.full_name,
            "job_title": iv.application.job.title,
            "action": action.lower(),
            "scheduled_start": iv.scheduled_start.isoformat(),
        },
        company=iv.application.job.company,
    )


def notify_interview_reminder(interview_id: str):
    from apps.interviews.models import Interview

    iv = Interview.objects.select_related("application__candidate__user", "application__job__company").filter(
        id=interview_id
    ).first()
    if not iv:
        return
    cand_user = iv.application.candidate.user
    queue_templated_email(
        user=cand_user,
        recipient_email=iv.application.candidate.email,
        template_key="INTERVIEW_REMINDER",
        context_data={
            "full_name": iv.application.candidate.full_name,
            "job_title": iv.application.job.title,
            "scheduled_start": iv.scheduled_start.isoformat(),
        },
        company=iv.application.job.company,
    )


def notify_offer_sent(offer_id: str):
    from apps.offers.models import Offer

    offer = Offer.objects.select_related(
        "application__candidate__user", "application__job__company"
    ).filter(id=offer_id).first()
    if not offer:
        return
    app = offer.application
    cand_user = app.candidate.user
    create_in_app_notification(
        user=cand_user,
        category=Notification.CategoryChoices.OFFER,
        title=f"Employment Offer: {app.job.title}",
        message=f"{app.job.company.name} has sent you an offer for {app.job.title}.",
        related_model="Offer",
        related_id=str(offer.id),
    )
    prefs, _ = NotificationPreference.objects.get_or_create(user=cand_user)
    if prefs.email_offer_updates:
        queue_templated_email(
            user=cand_user,
            recipient_email=app.candidate.email,
            template_key="OFFER_NOTIFICATION",
            context_data={
                "full_name": app.candidate.full_name,
                "job_title": app.job.title,
                "company_name": app.job.company.name,
            },
            company=app.job.company,
        )


def _in_quiet_hours(prefs: NotificationPreference) -> bool:
    from datetime import datetime
    from zoneinfo import ZoneInfo

    if not prefs.quiet_hours_start or not prefs.quiet_hours_end:
        return False
    try:
        tz = ZoneInfo(prefs.timezone_name or "UTC")
    except Exception:
        tz = ZoneInfo("UTC")
    now_hhmm = datetime.now(tz).strftime("%H:%M")
    start, end = prefs.quiet_hours_start, prefs.quiet_hours_end
    if start <= end:
        return start <= now_hhmm <= end
    return now_hhmm >= start or now_hhmm <= end


def dispatch_notification_event(
    *,
    user: User,
    event_key: str,
    category: str,
    title: str,
    message: str,
    idempotency_key: str,
    company_id=None,
    payload: dict | None = None,
    is_critical_security: bool = False,
):
    """
    Transactional outbox event dispatcher supporting In-App, Email, and SMS with
    deduplication, consent enforcement, quiet hours, and accurate delivery logs.
    """
    from django.db import IntegrityError, transaction
    from django.utils import timezone
    from apps.notifications.models import NotificationDelivery, NotificationEvent, NotificationRetry
    from apps.notifications.providers import send_email_via_provider, send_sms_via_provider

    try:
        with transaction.atomic():
            event = NotificationEvent.objects.create(
                event_key=event_key,
                category=category,
                user=user,
                company_id=company_id,
                title=title[:200],
                message=message,
                payload=payload or {},
                idempotency_key=idempotency_key,
                is_critical_security=is_critical_security,
            )
    except IntegrityError:
        return NotificationEvent.objects.filter(idempotency_key=idempotency_key).first()

    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    matrix_row = (prefs.channel_matrix or {}).get(event_key, {"in_app": True, "email": False, "sms": False})
    suppressed_global = (prefs.notifications_paused or prefs.do_not_disturb or _in_quiet_hours(prefs)) and not is_critical_security

    # 1. In-App Channel
    in_app_allowed = (prefs.in_app_enabled and matrix_row.get("in_app", True) and not suppressed_global) or is_critical_security
    if in_app_allowed:
        Notification.objects.create(
            user=user,
            category=category,
            title=title[:200],
            message=message,
            related_model=(payload or {}).get("related_model", ""),
            related_id=str((payload or {}).get("related_id", "")),
        )
        NotificationDelivery.objects.create(
            event=event,
            user=user,
            channel=NotificationDelivery.ChannelChoices.IN_APP,
            provider="nexora_in_app",
            recipient=str(user.id),
            status=NotificationDelivery.StatusChoices.DELIVERED,
            attempts=1,
            delivered_at=timezone.now(),
        )
    else:
        NotificationDelivery.objects.create(
            event=event,
            user=user,
            channel=NotificationDelivery.ChannelChoices.IN_APP,
            provider="nexora_in_app",
            recipient=str(user.id),
            status=NotificationDelivery.StatusChoices.SUPPRESSED,
            error_message="Suppressed by quiet hours, DND, or user preference.",
        )

    # 2. Email Channel
    email_allowed = (matrix_row.get("email", False) and not suppressed_global) or is_critical_security
    if email_allowed:
        dlv = NotificationDelivery.objects.create(
            event=event,
            user=user,
            channel=NotificationDelivery.ChannelChoices.EMAIL,
            provider="smtp",
            recipient=user.email,
            status=NotificationDelivery.StatusChoices.PENDING,
            attempts=1,
        )
        try:
            ext_id, prov = send_email_via_provider(to_email=user.email, subject=title, body_text=message)
            dlv.provider = prov
            dlv.external_id = ext_id
            dlv.status = NotificationDelivery.StatusChoices.SENT
            dlv.delivered_at = timezone.now()
            dlv.save()
        except Exception as exc:
            dlv.status = NotificationDelivery.StatusChoices.FAILED
            dlv.error_message = str(exc)[:500]
            dlv.save()
            NotificationRetry.objects.create(delivery=dlv, attempt_number=1, error_message=dlv.error_message)

    # 3. SMS Channel (Strictly requires user consent + enabled + phone)
    sms_requested = matrix_row.get("sms", False) and prefs.sms_enabled and prefs.sms_consent_granted
    full_phone = f"{prefs.sms_country_code}{prefs.sms_phone_number}" if prefs.sms_phone_number and not prefs.sms_phone_number.startswith("+") else (prefs.sms_phone_number or user.phone)
    if sms_requested and not suppressed_global:
        dlv = NotificationDelivery.objects.create(
            event=event,
            user=user,
            channel=NotificationDelivery.ChannelChoices.SMS,
            provider="sms",
            recipient=full_phone,
            status=NotificationDelivery.StatusChoices.PENDING,
            attempts=1,
        )
        try:
            if not prefs.phone_verified:
                raise RuntimeError("Phone number must be verified before sending SMS alerts.")
            ext_id, prov = send_sms_via_provider(to_phone=full_phone, message=f"NEXORA: {title} - {message}")
            dlv.provider = prov
            dlv.external_id = ext_id
            dlv.status = NotificationDelivery.StatusChoices.SENT
            dlv.delivered_at = timezone.now()
            dlv.save()
        except Exception as exc:
            dlv.status = NotificationDelivery.StatusChoices.FAILED
            dlv.error_message = str(exc)[:500]
            dlv.save()
            NotificationRetry.objects.create(delivery=dlv, attempt_number=1, error_message=dlv.error_message)

    event.processed_at = timezone.now()
    event.save(update_fields=["processed_at", "updated_at"])
    return event
