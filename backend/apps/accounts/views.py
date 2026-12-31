from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
import httpx
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.models import AccountDeletionRequest, MEMBER_ROLES, RoleChoices, SystemConfiguration, User, UserSession
from apps.accounts.permissions import IsSuperAdmin
from apps.accounts.serializers import (
    AccountDeletionRequestSerializer,
    AdminUserUpdateSerializer,
    CandidateRegistrationSerializer,
    ChangePasswordSerializer,
    CompanyRegistrationSerializer,
    ForgotPasswordSerializer,
    GoogleOAuthSerializer,
    LoginSerializer,
    LogoutSerializer,
    ResetPasswordSerializer,
    SystemConfigurationSerializer,
    UserSerializer,
    UserSessionSerializer,
    VerifyEmailSerializer,
)
from apps.accounts.services import (
    _issue_tokens_for_user,
    authenticate_user,
    create_deletion_request,
    export_user_personal_data,
    logout_user,
    register_candidate,
    register_company_admin,
    request_password_reset,
    reset_password_with_token,
    verify_email_token,
)
from apps.accounts.throttles import LoginRateThrottle, PasswordResetRateThrottle, RegisterRateThrottle
from apps.audit.services import log_audit_event


class CandidateRegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    def post(self, request):
        serializer = CandidateRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = register_candidate(serializer.validated_data)
        return Response(
            {
                "message": "Registration successful. Please verify your email.",
                "user": UserSerializer(result["user"]).data,
            },
            status=status.HTTP_201_CREATED,
        )


class CompanyRegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    def post(self, request):
        serializer = CompanyRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = register_company_admin(serializer.validated_data)
        return Response(
            {
                "message": "Company and administrator account created. Please verify your email.",
                "user": UserSerializer(result["user"]).data,
                "company_id": str(result["company"].id),
                "company_name": result["company"].name,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = authenticate_user(
            serializer.validated_data["email"],
            serializer.validated_data["password"],
            request,
        )
        return Response(
            {
                "access": result["tokens"]["access"],
                "refresh": result["tokens"]["refresh"],
                "user": UserSerializer(result["user"]).data,
            }
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user(request.user, serializer.validated_data["refresh"])
        return Response({"message": "Logged out successfully."})


class CustomTokenRefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = verify_email_token(serializer.validated_data["token"])
        return Response({"message": "Email verified successfully.", "email": user.email})


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_password_reset(serializer.validated_data["email"])
        return Response({"message": "If an account exists for that email, reset instructions have been sent."})


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_password_with_token(
            serializer.validated_data["token"],
            serializer.validated_data["new_password"],
        )
        return Response({"message": "Password has been reset successfully."})


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["current_password"]):
            return Response(
                {"current_password": ["Current password is incorrect."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        validate_password(serializer.validated_data["new_password"], user=user)
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        log_audit_event(action="PASSWORD_CHANGED", module="accounts", record_id=user.id, user=user)
        return Response({"message": "Password changed successfully."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class UserSessionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return UserSession.objects.filter(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        session = self.get_object()
        session.is_active = False
        session.revoked_at = timezone.now()
        session.save(update_fields=["is_active", "revoked_at", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class PersonalDataExportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(export_user_personal_data(request.user))


class AccountDeletionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        reqs = AccountDeletionRequest.objects.filter(user=request.user).order_by("-created_at")
        return Response(AccountDeletionRequestSerializer(reqs, many=True).data)

    def post(self, request):
        reason = request.data.get("reason", "")
        req = create_deletion_request(request.user, reason=reason)
        return Response(AccountDeletionRequestSerializer(req).data, status=status.HTTP_201_CREATED)


class PlatformUserAdminViewSet(viewsets.ModelViewSet):
    """Super Admin user lifecycle management."""

    serializer_class = AdminUserUpdateSerializer
    permission_classes = [IsSuperAdmin]
    queryset = User.objects.all().order_by("-created_at")
    search_fields = ["email", "full_name"]
    filterset_fields = ["role_code", "is_active", "is_verified"]
    http_method_names = ["get", "patch", "head", "options"]

    @action(detail=True, methods=["post"])
    def toggle_active(self, request, pk=None):
        user = self.get_object()
        if user.id == request.user.id:
            return Response({"detail": "You cannot deactivate your own account."}, status=400)
        user.is_active = not user.is_active
        user.save(update_fields=["is_active", "updated_at"])
        log_audit_event(
            action="USER_STATUS_CHANGED",
            module="accounts",
            record_id=user.id,
            user=request.user,
            new_values={"is_active": user.is_active},
        )
        return Response(AdminUserUpdateSerializer(user).data)


class SystemConfigurationView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return Response(SystemConfigurationSerializer(SystemConfiguration.get_solo()).data)

    def patch(self, request):
        config = SystemConfiguration.get_solo()
        serializer = SystemConfigurationSerializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit_event(
            action="SYSTEM_CONFIG_UPDATED",
            module="accounts",
            record_id=config.id,
            user=request.user,
            new_values=serializer.data,
        )
        return Response(serializer.data)


class OnboardingView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        role = request.data.get("role_code")
        if role in MEMBER_ROLES and user.role_code in MEMBER_ROLES:
            user.role_code = role
        user.onboarding_completed = True
        user.save(update_fields=["role_code", "onboarding_completed", "updated_at"])
        if hasattr(user, "candidate_profile"):
            p = user.candidate_profile
            for field in ("headline", "location", "career_goal", "preferred_work_mode", "current_position"):
                if field in request.data:
                    setattr(p, field, request.data[field])
            if "is_fresher" in request.data:
                p.is_fresher = bool(request.data["is_fresher"])
            if "open_to_work" in request.data:
                p.open_to_work = bool(request.data["open_to_work"])
            p.save()
        return Response(UserSerializer(user).data)


class GoogleOAuthView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not settings.GOOGLE_OAUTH_CLIENT_ID:
            return Response(
                {"detail": "Google OAuth is not configured on this server (missing GOOGLE_OAUTH_CLIENT_ID)."},
                status=status.HTTP_501_NOT_IMPLEMENTED,
            )
        serializer = GoogleOAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        id_token = serializer.validated_data["id_token"]
        try:
            resp = httpx.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token},
                timeout=8.0,
            )
            if resp.status_code != 200:
                return Response({"detail": "Invalid Google ID token."}, status=401)
            info = resp.json()
            if info.get("aud") != settings.GOOGLE_OAUTH_CLIENT_ID:
                return Response({"detail": "Google token audience mismatch."}, status=401)
            email = info["email"].lower().strip()
        except Exception:
            return Response({"detail": "Unable to verify Google OAuth token."}, status=502)

        user = User.objects.filter(email=email).first()
        if not user:
            role_code = serializer.validated_data.get("role_code", RoleChoices.PROFESSIONAL)
            user = User.objects.create_user(
                email=email,
                full_name=info.get("name") or email.split("@")[0],
                role_code=role_code if role_code in MEMBER_ROLES else RoleChoices.PROFESSIONAL,
                is_verified=True,
                is_active=True,
            )
            from apps.candidates.models import CandidateProfile, ConsentRecord
            from apps.profiles.models import ProfilePrivacySetting

            profile = CandidateProfile.objects.create(
                user=user, full_name=user.full_name, email=user.email
            )
            ConsentRecord.objects.create(candidate=profile, consent_type="DATA_PROCESSING", granted=True)
            ProfilePrivacySetting.objects.get_or_create(user=user)

        tokens = _issue_tokens_for_user(user, request)
        return Response({"access": tokens["access"], "refresh": tokens["refresh"], "user": UserSerializer(user).data})
