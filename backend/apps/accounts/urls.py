from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.accounts.views import (
    AccountDeletionView,
    CandidateRegisterView,
    ChangePasswordView,
    CompanyRegisterView,
    CustomTokenRefreshView,
    ForgotPasswordView,
    GoogleOAuthView,
    LoginView,
    LogoutView,
    MeView,
    OnboardingView,
    PersonalDataExportView,
    PlatformUserAdminViewSet,
    ResetPasswordView,
    SystemConfigurationView,
    UserSessionViewSet,
    VerifyEmailView,
)

router = DefaultRouter()
router.register("sessions", UserSessionViewSet, basename="user-session")
router.register("admin/users", PlatformUserAdminViewSet, basename="platform-user")

urlpatterns = [
    path("register/candidate/", CandidateRegisterView.as_view(), name="register-candidate"),
    path("register/member/", CandidateRegisterView.as_view(), name="register-member"),
    path("register/company/", CompanyRegisterView.as_view(), name="register-company"),
    path("google/", GoogleOAuthView.as_view(), name="google-oauth"),
    path("onboarding/", OnboardingView.as_view(), name="onboarding"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("token/refresh/", CustomTokenRefreshView.as_view(), name="token-refresh"),
    path("verify-email/", VerifyEmailView.as_view(), name="verify-email"),
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot-password"),
    path("reset-password/", ResetPasswordView.as_view(), name="reset-password"),
    path("change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("me/data-export/", PersonalDataExportView.as_view(), name="data-export"),
    path("me/delete-request/", AccountDeletionView.as_view(), name="account-delete-request"),
    path("admin/config/", SystemConfigurationView.as_view(), name="system-config"),
    path("", include(router.urls)),
]
