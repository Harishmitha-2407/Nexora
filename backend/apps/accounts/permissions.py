from rest_framework import permissions
from apps.accounts.models import MEMBER_ROLES, RoleChoices


def get_user_membership(user):
    """Return active CompanyMembership for a non-candidate company member, or None."""
    if not user or not user.is_authenticated:
        return None
    cached = getattr(user, "_cached_active_membership", None)
    if cached is not None:
        return cached
    membership = (
        user.company_memberships.select_related("company", "department")
        .filter(is_active=True, company__is_deleted=False, company__is_active=True)
        .first()
    )
    user._cached_active_membership = membership
    return membership


def get_user_company(user):
    membership = get_user_membership(user)
    return membership.company if membership else None


def get_user_company_id(user):
    company = get_user_company(user)
    return company.id if company else None


class IsSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_super_admin())


class IsCompanyAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_super_admin():
            return True
        return request.user.role_code == RoleChoices.COMPANY_ADMIN and get_user_company_id(request.user) is not None


class IsCompanyAdminOrSuperAdmin(IsCompanyAdmin):
    pass


class IsRecruiterOrAbove(permissions.BasePermission):
    ALLOWED = {RoleChoices.SUPER_ADMIN, RoleChoices.COMPANY_ADMIN, RoleChoices.RECRUITER}

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_super_admin():
            return True
        return request.user.role_code in self.ALLOWED and get_user_company_id(request.user) is not None


class IsHiringTeamMember(permissions.BasePermission):
    ALLOWED = {
        RoleChoices.SUPER_ADMIN,
        RoleChoices.COMPANY_ADMIN,
        RoleChoices.RECRUITER,
        RoleChoices.HIRING_MANAGER,
    }

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_super_admin():
            return True
        return request.user.role_code in self.ALLOWED and get_user_company_id(request.user) is not None


class IsInterviewerOrAbove(permissions.BasePermission):
    ALLOWED = {
        RoleChoices.SUPER_ADMIN,
        RoleChoices.COMPANY_ADMIN,
        RoleChoices.RECRUITER,
        RoleChoices.HIRING_MANAGER,
        RoleChoices.INTERVIEWER,
    }

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_super_admin():
            return True
        return request.user.role_code in self.ALLOWED and get_user_company_id(request.user) is not None


class IsCandidate(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role_code in MEMBER_ROLES
        )


class IsTalentMember(IsCandidate):
    pass


class TenantObjectPermission(permissions.BasePermission):
    """Ensure company-scoped objects cannot be accessed across tenants."""

    def has_object_permission(self, request, view, obj):
        if request.user.is_super_admin():
            return True
        user_company_id = get_user_company_id(request.user)
        obj_company_id = getattr(obj, "company_id", None)
        if obj_company_id is None and hasattr(obj, "job"):
            obj_company_id = getattr(obj.job, "company_id", None)
        if obj_company_id is None and hasattr(obj, "application"):
            obj_company_id = getattr(obj.application.job, "company_id", None)
        return bool(user_company_id and obj_company_id and user_company_id == obj_company_id)
