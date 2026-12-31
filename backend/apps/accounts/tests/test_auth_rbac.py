import pytest
from django.core import mail
from rest_framework.test import APIClient
from apps.accounts.models import EmailVerificationToken, PasswordResetToken, RoleChoices, User


@pytest.mark.django_db(transaction=True)
def test_candidate_and_company_registration_login_refresh_and_reset():
    client = APIClient()

    # Candidate registration (cannot self-assign privileged role)
    resp = client.post(
        "/api/v1/auth/register/candidate/",
        {
            "email": "cand1@example.com",
            "password": "StrongPassword!123",
            "full_name": "Candidate One",
            "consent_data_processing": True,
            "role_code": "SUPER_ADMIN",
        },
        format="json",
    )
    assert resp.status_code == 201
    assert resp.data["user"]["role_code"] == RoleChoices.CANDIDATE
    assert len(mail.outbox) == 1

    # Verify email
    token_obj = EmailVerificationToken.objects.get(user__email="cand1@example.com")
    v_resp = client.post("/api/v1/auth/verify-email/", {"token": str(token_obj.token)}, format="json")
    assert v_resp.status_code == 200
    assert User.objects.get(email="cand1@example.com").is_verified is True

    # Login
    login_resp = client.post(
        "/api/v1/auth/login/",
        {"email": "cand1@example.com", "password": "StrongPassword!123"},
        format="json",
    )
    assert login_resp.status_code == 200
    access = login_resp.data["access"]
    refresh = login_resp.data["refresh"]

    # Refresh token rotation
    ref_resp = client.post("/api/v1/auth/token/refresh/", {"refresh": refresh}, format="json")
    assert ref_resp.status_code == 200
    assert "access" in ref_resp.data
    new_refresh = ref_resp.data["refresh"]

    # Password reset
    client.post("/api/v1/auth/forgot-password/", {"email": "cand1@example.com"}, format="json")
    reset_tok = PasswordResetToken.objects.get(user__email="cand1@example.com")
    r_resp = client.post(
        "/api/v1/auth/reset-password/",
        {"token": str(reset_tok.token), "new_password": "NewStrongPassword!999"},
        format="json",
    )
    assert r_resp.status_code == 200

    # Logout using new access token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    out_resp = client.post("/api/v1/auth/logout/", {"refresh": new_refresh}, format="json")
    assert out_resp.status_code == 200


@pytest.mark.django_db
def test_login_lockout_after_failed_attempts():
    client = APIClient()
    User.objects.create_user(
        email="locked@example.com",
        password="ValidPassword!123",
        full_name="Locked User",
        role_code=RoleChoices.CANDIDATE,
    )
    for _ in range(5):
        r = client.post(
            "/api/v1/auth/login/",
            {"email": "locked@example.com", "password": "WrongPassword"},
            format="json",
        )
        assert r.status_code == 401

    locked_resp = client.post(
        "/api/v1/auth/login/",
        {"email": "locked@example.com", "password": "ValidPassword!123"},
        format="json",
    )
    assert locked_resp.status_code == 401
    assert "locked" in locked_resp.data["error"]["message"].lower()


@pytest.mark.django_db
def test_role_permissions_and_company_isolation():
    client = APIClient()
    # Register Company A
    client.post(
        "/api/v1/auth/register/company/",
        {
            "email": "admina@compa.com",
            "password": "StrongPassword!123",
            "full_name": "Admin A",
            "company_name": "Company Alpha",
        },
        format="json",
    )
    # Register Company B
    client.post(
        "/api/v1/auth/register/company/",
        {
            "email": "adminb@compb.com",
            "password": "StrongPassword!123",
            "full_name": "Admin B",
            "company_name": "Company Beta",
        },
        format="json",
    )

    login_a = client.post(
        "/api/v1/auth/login/",
        {"email": "admina@compa.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_a}")

    job_resp = client.post(
        "/api/v1/jobs/",
        {
            "title": "Alpha Secret Engineer",
            "description": "Build Alpha systems",
            "required_skills": ["Python", "Django"],
        },
        format="json",
    )
    assert job_resp.status_code == 201
    job_a_id = job_resp.data["id"]

    # Login as Company B admin: must NOT see Company A's draft job
    login_b = client.post(
        "/api/v1/auth/login/",
        {"email": "adminb@compb.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_b}")

    get_a = client.get(f"/api/v1/jobs/{job_a_id}/")
    assert get_a.status_code == 404
    list_b = client.get("/api/v1/jobs/")
    assert list_b.data["count"] == 0
