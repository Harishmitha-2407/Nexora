from datetime import timedelta
import uuid
from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.utils import timezone
from apps.common.models import TimeStampedModel


class RoleChoices(models.TextChoices):
    SUPER_ADMIN = "SUPER_ADMIN", "Super Admin"
    COMPANY_ADMIN = "COMPANY_ADMIN", "Company Admin"
    RECRUITER = "RECRUITER", "Recruiter"
    HIRING_MANAGER = "HIRING_MANAGER", "Hiring Manager"
    INTERVIEWER = "INTERVIEWER", "Interviewer"
    PROFESSIONAL = "PROFESSIONAL", "Professional Member"
    JOB_SEEKER = "JOB_SEEKER", "Job Seeker"
    STUDENT_FRESHER = "STUDENT_FRESHER", "Student / Fresher"
    CAREER_MENTOR = "CAREER_MENTOR", "Career Mentor"
    CANDIDATE = "CANDIDATE", "Candidate"


MEMBER_ROLES = {
    RoleChoices.CANDIDATE,
    RoleChoices.PROFESSIONAL,
    RoleChoices.JOB_SEEKER,
    RoleChoices.STUDENT_FRESHER,
    RoleChoices.CAREER_MENTOR,
}


class Permission(TimeStampedModel):
    code = models.CharField(max_length=100, unique=True)
    name = models.CharField(max_length=150)
    module = models.CharField(max_length=64, db_index=True)
    description = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["module", "code"]

    def __str__(self):
        return self.code


class Role(TimeStampedModel):
    code = models.CharField(max_length=32, choices=RoleChoices.choices, unique=True)
    name = models.CharField(max_length=64)
    description = models.TextField(blank=True, default="")
    permissions = models.ManyToManyField(Permission, blank=True, related_name="roles")

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        email = self.normalize_email(email).lower()
        extra_fields.setdefault("is_active", True)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str, **extra_fields):
        extra_fields.setdefault("role_code", RoleChoices.SUPER_ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_verified", True)
        extra_fields.setdefault("is_active", True)
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    email = models.EmailField(unique=True, db_index=True)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=32, blank=True, default="")
    role_code = models.CharField(
        max_length=32,
        choices=RoleChoices.choices,
        default=RoleChoices.CANDIDATE,
        db_index=True,
    )
    role_ref = models.ForeignKey(
        Role, on_delete=models.SET_NULL, null=True, blank=True, related_name="users"
    )
    is_active = models.BooleanField(default=True, db_index=True)
    is_verified = models.BooleanField(default=False)
    is_staff = models.BooleanField(default=False)
    onboarding_completed = models.BooleanField(default=False)
    timezone_name = models.CharField(max_length=64, default="UTC")
    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} <{self.email}>"

    def is_super_admin(self) -> bool:
        return self.role_code == RoleChoices.SUPER_ADMIN or self.is_superuser

    def is_company_admin(self) -> bool:
        return self.role_code == RoleChoices.COMPANY_ADMIN

    def is_recruiter(self) -> bool:
        return self.role_code == RoleChoices.RECRUITER

    def is_hiring_manager(self) -> bool:
        return self.role_code == RoleChoices.HIRING_MANAGER

    def is_interviewer(self) -> bool:
        return self.role_code == RoleChoices.INTERVIEWER

    def is_candidate(self) -> bool:
        return self.role_code in MEMBER_ROLES

    def is_member(self) -> bool:
        return self.role_code in MEMBER_ROLES

    def is_locked(self) -> bool:
        return bool(self.locked_until and self.locked_until > timezone.now())


class UserSession(TimeStampedModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sessions")
    refresh_jti = models.CharField(max_length=128, unique=True, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=512, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class EmailVerificationToken(TimeStampedModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="verification_tokens")
    token = models.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(hours=24)
        super().save(*args, **kwargs)

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()


class PasswordResetToken(TimeStampedModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="password_reset_tokens")
    token = models.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(hours=2)
        super().save(*args, **kwargs)

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()


class SystemConfiguration(TimeStampedModel):
    """Platform-wide configuration managed by Super Admin."""

    singleton_key = models.CharField(max_length=32, unique=True, default="default")
    allow_company_registration = models.BooleanField(default=True)
    allow_candidate_registration = models.BooleanField(default=True)
    ocr_enabled = models.BooleanField(default=True)
    max_resume_size_mb = models.PositiveIntegerField(default=10)
    default_retention_days = models.PositiveIntegerField(default=365)
    maintenance_mode = models.BooleanField(default=False)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(singleton_key="default")
        return obj


class AccountDeletionRequest(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="deletion_requests")
    reason = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=StatusChoices.choices, default=StatusChoices.PENDING)
    scheduled_for = models.DateTimeField()
    processed_at = models.DateTimeField(null=True, blank=True)
