from datetime import datetime, timedelta, timezone as dt_timezone
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import (
    AccountDeletionRequest,
    EmailVerificationToken,
    PasswordResetToken,
    RoleChoices,
    SystemConfiguration,
    User,
    UserSession,
)
from apps.audit.services import log_audit_event
from apps.common.middleware import get_current_client_ip
from apps.companies.models import Company, CompanyMembership, CompanySettings


MAX_FAILED_LOGINS = 5
LOCKOUT_MINUTES = 15


def _issue_tokens_for_user(user: User, request) -> dict:
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role_code
    jti = str(refresh["jti"])
    exp_ts = int(refresh["exp"])
    expires_at = datetime.fromtimestamp(exp_ts, tz=dt_timezone.utc)
    ip = get_current_client_ip() or None
    user_agent = request.META.get("HTTP_USER_AGENT", "")[:512] if request else ""
    UserSession.objects.create(
        user=user,
        refresh_jti=jti,
        ip_address=ip,
        user_agent=user_agent,
        expires_at=expires_at,
    )
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


@transaction.atomic
def register_candidate(validated_data: dict) -> dict:
    config = SystemConfiguration.get_solo()
    if not config.allow_candidate_registration:
        raise PermissionDenied("Candidate registration is currently disabled.")
    if not validated_data.get("consent_data_processing", True):
        raise ValidationError({"consent_data_processing": "Data processing consent is required to register."})

    validate_password(validated_data["password"])
    requested_role = validated_data.get("role_code", RoleChoices.CANDIDATE)
    from apps.accounts.models import MEMBER_ROLES

    safe_role = requested_role if requested_role in MEMBER_ROLES else RoleChoices.CANDIDATE

    user = User.objects.create_user(
        email=validated_data["email"],
        password=validated_data["password"],
        full_name=validated_data["full_name"],
        phone=validated_data.get("phone", ""),
        role_code=safe_role,
        is_verified=False,
        is_active=True,
    )

    from apps.candidates.models import CandidateProfile, ConsentRecord

    profile = CandidateProfile.objects.create(
        user=user,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        is_fresher=(safe_role == RoleChoices.STUDENT_FRESHER),
    )
    from apps.profiles.models import ProfilePrivacySetting

    ProfilePrivacySetting.objects.get_or_create(user=user)
    ConsentRecord.objects.create(
        candidate=profile,
        consent_type="DATA_PROCESSING",
        granted=True,
        ip_address=get_current_client_ip() or None,
    )

    token_obj = EmailVerificationToken.objects.create(user=user)
    from apps.notifications.services import queue_verification_email

    transaction.on_commit(lambda: queue_verification_email(user.id, str(token_obj.token)))
    log_audit_event(
        action="CANDIDATE_REGISTERED",
        module="accounts",
        record_id=user.id,
        user=user,
        new_values={"email": user.email, "role_code": user.role_code},
    )
    return {"user": user, "verification_token": str(token_obj.token)}


@transaction.atomic
def register_company_admin(validated_data: dict) -> dict:
    config = SystemConfiguration.get_solo()
    if not config.allow_company_registration:
        raise PermissionDenied("Company registration is currently disabled.")

    validate_password(validated_data["password"])

    user = User.objects.create_user(
        email=validated_data["email"],
        password=validated_data["password"],
        full_name=validated_data["full_name"],
        phone=validated_data.get("phone", ""),
        role_code=RoleChoices.COMPANY_ADMIN,
        is_verified=False,
        is_active=True,
    )

    company = Company.objects.create(
        name=validated_data["company_name"],
        industry=validated_data.get("industry", ""),
        company_size=validated_data.get("company_size", "11-50"),
        location=validated_data.get("location", ""),
        website=validated_data.get("website", ""),
    )
    CompanySettings.objects.create(company=company)
    CompanyMembership.objects.create(
        user=user,
        company=company,
        role_code=CompanyMembership.MemberRoleChoices.COMPANY_ADMIN,
        job_title="Company Administrator",
        is_active=True,
    )

    token_obj = EmailVerificationToken.objects.create(user=user)
    from apps.notifications.services import queue_verification_email

    transaction.on_commit(lambda: queue_verification_email(user.id, str(token_obj.token)))
    log_audit_event(
        action="COMPANY_REGISTERED",
        module="accounts",
        record_id=company.id,
        user=user,
        company_id=company.id,
        new_values={"company_name": company.name, "admin_email": user.email},
    )
    return {"user": user, "company": company, "verification_token": str(token_obj.token)}


def authenticate_user(email: str, password: str, request) -> dict:
    normalized_email = email.lower().strip()
    user_obj = User.objects.filter(email=normalized_email).first()

    if user_obj and user_obj.is_locked():
        raise AuthenticationFailed("Account is temporarily locked due to repeated failed login attempts. Try again later.")

    if user_obj and not user_obj.is_active:
        raise AuthenticationFailed("This account has been deactivated. Contact support or your administrator.")

    user = authenticate(request=request, username=normalized_email, password=password)
    if not user:
        if user_obj:
            user_obj.failed_login_attempts += 1
            if user_obj.failed_login_attempts >= MAX_FAILED_LOGINS:
                user_obj.locked_until = timezone.now() + timedelta(minutes=LOCKOUT_MINUTES)
            user_obj.save(update_fields=["failed_login_attempts", "locked_until", "updated_at"])
        log_audit_event(
            action="LOGIN_FAILED",
            module="accounts",
            record_id=normalized_email,
            new_values={"email": normalized_email},
        )
        raise AuthenticationFailed("Invalid email or password.")

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = timezone.now()
    user.last_login_ip = get_current_client_ip() or None
    user.save(update_fields=["failed_login_attempts", "locked_until", "last_login", "last_login_ip", "updated_at"])

    tokens = _issue_tokens_for_user(user, request)
    log_audit_event(
        action="LOGIN_SUCCESS",
        module="accounts",
        record_id=user.id,
        user=user,
    )
    return {"user": user, "tokens": tokens}


def logout_user(user: User, refresh_token_str: str) -> None:
    try:
        token = RefreshToken(refresh_token_str)
        jti = str(token.get("jti", ""))
        token.blacklist()
        if jti:
            UserSession.objects.filter(user=user, refresh_jti=jti, is_active=True).update(
                is_active=False, revoked_at=timezone.now()
            )
    except Exception as exc:
        raise ValidationError({"refresh": "Invalid or expired refresh token."}) from exc

    log_audit_event(action="LOGOUT", module="accounts", record_id=user.id, user=user)


@transaction.atomic
def verify_email_token(token_uuid) -> User:
    token_obj = EmailVerificationToken.objects.select_related("user").filter(token=token_uuid).first()
    if not token_obj or not token_obj.is_valid:
        raise ValidationError({"token": "Verification link is invalid or has expired."})

    token_obj.used_at = timezone.now()
    token_obj.save(update_fields=["used_at", "updated_at"])
    user = token_obj.user
    user.is_verified = True
    user.save(update_fields=["is_verified", "updated_at"])
    log_audit_event(action="EMAIL_VERIFIED", module="accounts", record_id=user.id, user=user)
    return user


def request_password_reset(email: str) -> None:
    user = User.objects.filter(email=email.lower().strip(), is_active=True).first()
    if not user:
        return  # Prevent account enumeration
    token_obj = PasswordResetToken.objects.create(user=user)
    from apps.notifications.services import queue_password_reset_email

    queue_password_reset_email(user.id, str(token_obj.token))
    log_audit_event(action="PASSWORD_RESET_REQUESTED", module="accounts", record_id=user.id, user=user)


@transaction.atomic
def reset_password_with_token(token_uuid, new_password: str) -> None:
    token_obj = PasswordResetToken.objects.select_related("user").filter(token=token_uuid).first()
    if not token_obj or not token_obj.is_valid:
        raise ValidationError({"token": "Password reset token is invalid or has expired."})

    user = token_obj.user
    validate_password(new_password, user=user)
    user.set_password(new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    user.save(update_fields=["password", "failed_login_attempts", "locked_until", "updated_at"])

    token_obj.used_at = timezone.now()
    token_obj.save(update_fields=["used_at", "updated_at"])
    UserSession.objects.filter(user=user, is_active=True).update(is_active=False, revoked_at=timezone.now())
    log_audit_event(action="PASSWORD_RESET_COMPLETED", module="accounts", record_id=user.id, user=user)


def export_user_personal_data(user: User) -> dict:
    payload = {
        "exported_at": timezone.now().isoformat(),
        "account": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "phone": user.phone,
            "role_code": user.role_code,
            "created_at": user.created_at.isoformat(),
        },
    }
    if hasattr(user, "candidate_profile"):
        profile = user.candidate_profile
        payload["candidate_profile"] = {
            "location": profile.location,
            "summary": profile.summary,
            "skills": list(profile.skills.values_list("canonical_name", flat=True)),
            "education": list(profile.education_entries.values("institution", "degree", "field_of_study", "start_date", "end_date")),
            "experience": list(profile.experience_entries.values("company_name", "job_title", "start_date", "end_date")),
            "applications": list(profile.applications.values("id", "job__title", "status", "applied_at")),
            "consents": list(profile.consents.values("consent_type", "granted", "updated_at")),
        }
    log_audit_event(action="USER_DATA_EXPORTED", module="accounts", record_id=user.id, user=user)
    return payload


@transaction.atomic
def create_deletion_request(user: User, reason: str = "") -> AccountDeletionRequest:
    retention_grace_days = 7
    req = AccountDeletionRequest.objects.create(
        user=user,
        reason=reason,
        scheduled_for=timezone.now() + timedelta(days=retention_grace_days),
    )
    log_audit_event(
        action="ACCOUNT_DELETION_REQUESTED",
        module="accounts",
        record_id=req.id,
        user=user,
        new_values={"scheduled_for": req.scheduled_for.isoformat()},
    )
    return req
