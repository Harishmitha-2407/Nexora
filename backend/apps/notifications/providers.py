import os
import httpx
from django.conf import settings
from django.core.mail import EmailMultiAlternatives


def send_email_via_provider(*, to_email: str, subject: str, body_text: str, body_html: str = "") -> tuple[str, str]:
    """
    Send email via configured provider (SMTP / Resend / SendGrid / SES-SMTP).
    Returns (external_message_id, provider_name) or raises on failure.
    """
    provider = os.environ.get("EMAIL_PROVIDER", "smtp").lower()

    if provider == "sendgrid":
        api_key = os.environ.get("SENDGRID_API_KEY", "")
        if not api_key:
            raise RuntimeError("SENDGRID_API_KEY is not configured.")
        resp = httpx.post(
            "https://api.sendgrid.com/v3/mail/send",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "personalizations": [{"to": [{"email": to_email}]}],
                "from": {"email": settings.DEFAULT_FROM_EMAIL},
                "subject": subject,
                "content": [{"type": "text/plain", "value": body_text}]
                + ([{"type": "text/html", "value": body_html}] if body_html else []),
            },
            timeout=12.0,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"SendGrid HTTP {resp.status_code}: {resp.text[:240]}")
        return resp.headers.get("X-Message-Id", "sendgrid-accepted"), "sendgrid"

    if provider == "resend":
        api_key = os.environ.get("RESEND_API_KEY", "")
        if not api_key:
            raise RuntimeError("RESEND_API_KEY is not configured.")
        resp = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": [to_email],
                "subject": subject,
                "text": body_text,
                **({"html": body_html} if body_html else {}),
            },
            timeout=12.0,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"Resend HTTP {resp.status_code}: {resp.text[:240]}")
        return str(resp.json().get("id", "resend-accepted")), "resend"

    # Default Django SMTP / configured backend
    msg = EmailMultiAlternatives(
        subject=subject,
        body=body_text,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to_email],
    )
    if body_html:
        msg.attach_alternative(body_html, "text/html")
    sent_count = msg.send(fail_silently=False)
    if sent_count <= 0:
        raise RuntimeError("Email backend returned 0 delivered messages.")
    return "smtp-accepted", "smtp"


def send_sms_via_provider(*, to_phone: str, message: str) -> tuple[str, str]:
    """
    Send SMS via configured SMS provider (Twilio or MSG91).
    Never simulates success when credentials are missing.
    """
    provider = os.environ.get("SMS_PROVIDER", "none").lower()
    if not to_phone:
        raise RuntimeError("Recipient phone number is empty.")

    if provider == "twilio":
        sid = os.environ.get("TWILIO_ACCOUNT_SID", "")
        token = os.environ.get("TWILIO_AUTH_TOKEN", "")
        from_num = os.environ.get("TWILIO_FROM_NUMBER", "")
        if not (sid and token and from_num):
            raise RuntimeError("Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) are not configured.")
        resp = httpx.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
            auth=(sid, token),
            data={"From": from_num, "To": to_phone, "Body": message[:160]},
            timeout=12.0,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"Twilio HTTP {resp.status_code}: {resp.text[:240]}")
        return str(resp.json().get("sid", "")), "twilio"

    if provider == "msg91":
        auth_key = os.environ.get("MSG91_AUTH_KEY", "")
        sender_id = os.environ.get("MSG91_SENDER_ID", "NEXORA")
        if not auth_key:
            raise RuntimeError("MSG91_AUTH_KEY is not configured.")
        resp = httpx.post(
            "https://control.msg91.com/api/v5/flow/",
            headers={"authkey": auth_key, "Content-Type": "application/json"},
            json={"sender": sender_id, "mobiles": to_phone.lstrip("+"), "message": message[:160]},
            timeout=12.0,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"MSG91 HTTP {resp.status_code}: {resp.text[:240]}")
        return str(resp.json().get("request_id", "msg91-accepted")), "msg91"

    raise RuntimeError(
        "No external SMS provider configured (set SMS_PROVIDER=twilio or msg91 and provider credentials in .env)."
    )
