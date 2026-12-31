from datetime import date, timedelta
import pytest
from django.utils import timezone
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_full_recruitment_lifecycle_from_job_to_hire():
    api = APIClient()

    # 1. Register Company & Admin
    api.post(
        "/api/v1/auth/register/company/",
        {
            "email": "admin@techco.com",
            "password": "StrongPassword!123",
            "full_name": "Alice Admin",
            "company_name": "TechCo",
        },
        format="json",
    )
    admin_tok = api.post(
        "/api/v1/auth/login/",
        {"email": "admin@techco.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_tok}")

    # Invite Recruiter & Interviewer
    rec_resp = api.post(
        "/api/v1/companies/members/",
        {
            "email": "rec@techco.com",
            "full_name": "Bob Recruiter",
            "password": "StrongPassword!123",
            "role_code": "RECRUITER",
        },
        format="json",
    )
    assert rec_resp.status_code == 201

    int_resp = api.post(
        "/api/v1/companies/members/",
        {
            "email": "int@techco.com",
            "full_name": "Carol Interviewer",
            "password": "StrongPassword!123",
            "role_code": "INTERVIEWER",
        },
        format="json",
    )
    assert int_resp.status_code == 201
    interviewer_user_id = int_resp.data["user"]

    # 2. Recruiter logs in, creates & publishes job
    rec_tok = api.post(
        "/api/v1/auth/login/",
        {"email": "rec@techco.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    rec_client = APIClient()
    rec_client.credentials(HTTP_AUTHORIZATION=f"Bearer {rec_tok}")

    job_resp = rec_client.post(
        "/api/v1/jobs/",
        {
            "title": "Full Stack Engineer",
            "description": "React and Django engineer.",
            "required_skills": ["React.js", "Django", "PostgreSQL"],
            "min_experience": "1.0",
            "max_experience": "5.0",
        },
        format="json",
    )
    job_id = job_resp.data["id"]
    rec_client.post(f"/api/v1/jobs/{job_id}/publish/")

    # 3. Candidate registers, updates profile, applies
    cand_client = APIClient()
    cand_client.post(
        "/api/v1/auth/register/candidate/",
        {
            "email": "hireme@example.com",
            "password": "StrongPassword!123",
            "full_name": "Dave Candidate",
            "consent_data_processing": True,
        },
        format="json",
    )
    cand_tok = cand_client.post(
        "/api/v1/auth/login/",
        {"email": "hireme@example.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    cand_client.credentials(HTTP_AUTHORIZATION=f"Bearer {cand_tok}")

    cand_client.patch(
        "/api/v1/candidates/me/",
        {
            "location": "Remote",
            "summary": "Experienced React and Django developer.",
            "total_experience_years": "3.0",
            "skill_names": ["React.js", "Django", "PostgreSQL"],
        },
        format="json",
    )

    app_resp = cand_client.post("/api/v1/applications/", {"job": job_id}, format="json")
    assert app_resp.status_code == 201
    app_id = app_resp.data["id"]

    # Duplicate application must be rejected
    dup_app = cand_client.post("/api/v1/applications/", {"job": job_id}, format="json")
    assert dup_app.status_code == 409

    # 4. Recruiter shortlists candidate
    assert rec_client.post(
        f"/api/v1/applications/{app_id}/transition/", {"status": "UNDER_REVIEW"}, format="json"
    ).status_code == 200
    assert rec_client.post(
        f"/api/v1/applications/{app_id}/transition/", {"status": "SHORTLISTED"}, format="json"
    ).status_code == 200

    # Invalid direct jump SHORTLISTED -> HIRED must be rejected
    bad_jump = rec_client.post(
        f"/api/v1/applications/{app_id}/transition/", {"status": "HIRED"}, format="json"
    )
    assert bad_jump.status_code == 400

    # 5. Schedule Interview + Conflict check
    start = timezone.now() + timedelta(days=1)
    end = start + timedelta(hours=1)
    iv_resp = rec_client.post(
        "/api/v1/interviews/",
        {
            "application": app_id,
            "interviewer_ids": [interviewer_user_id],
            "interview_type": "TECHNICAL",
            "mode": "VIDEO",
            "scheduled_start": start.isoformat(),
            "scheduled_end": end.isoformat(),
            "meeting_link": "https://meet.example.com/room-1",
        },
        format="json",
    )
    assert iv_resp.status_code == 201
    iv_id = iv_resp.data["id"]

    # Overlapping interview for same interviewer must conflict (409)
    conflict_resp = rec_client.post(
        "/api/v1/interviews/",
        {
            "application": app_id,
            "interviewer_ids": [interviewer_user_id],
            "scheduled_start": (start + timedelta(minutes=15)).isoformat(),
            "scheduled_end": (end + timedelta(minutes=15)).isoformat(),
        },
        format="json",
    )
    assert conflict_resp.status_code == 409

    # 6. Interviewer submits feedback (Candidate must NOT see feedback)
    int_tok = api.post(
        "/api/v1/auth/login/",
        {"email": "int@techco.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    int_client = APIClient()
    int_client.credentials(HTTP_AUTHORIZATION=f"Bearer {int_tok}")

    fb_resp = int_client.post(
        f"/api/v1/interviews/{iv_id}/feedback/",
        {
            "technical_rating": 5,
            "problem_solving_rating": 5,
            "communication_rating": 4,
            "experience_rating": 4,
            "role_competency_rating": 5,
            "strengths": "Solid Django/React architecture.",
            "areas_for_improvement": "Minor SQL tuning.",
            "recommendation": "STRONG_HIRE",
        },
        format="json",
    )
    assert fb_resp.status_code == 201

    cand_iv = cand_client.get(f"/api/v1/interviews/{iv_id}/")
    assert cand_iv.status_code == 200
    assert cand_iv.data["feedback_entries"] == []

    # Mark interview completed
    rec_client.post(
        f"/api/v1/interviews/{iv_id}/attendance/", {"status": "COMPLETED"}, format="json"
    )

    # 7. Offer workflow: Create -> Cannot Send before Approval -> Admin Approves -> Send -> Candidate Accepts
    offer_resp = rec_client.post(
        "/api/v1/offers/",
        {
            "application": app_id,
            "salary_amount": "115000.00",
            "currency": "USD",
            "employment_type": "FULL_TIME",
            "joining_date": (date.today() + timedelta(days=30)).isoformat(),
            "expiry_date": (date.today() + timedelta(days=10)).isoformat(),
            "terms_and_conditions": "Standard full-time employment offer.",
        },
        format="json",
    )
    assert offer_resp.status_code == 201
    offer_id = offer_resp.data["id"]

    # Sending unapproved offer must fail
    assert rec_client.post(f"/api/v1/offers/{offer_id}/send/").status_code == 400

    rec_client.post(f"/api/v1/offers/{offer_id}/submit-approval/")
    # Company admin approves
    assert api.post(f"/api/v1/offers/{offer_id}/approve/").status_code == 200
    # Recruiter sends offer
    assert rec_client.post(f"/api/v1/offers/{offer_id}/send/").status_code == 200

    # Candidate accepts offer -> application becomes HIRED
    acc_resp = cand_client.post(f"/api/v1/offers/{offer_id}/accept/", {}, format="json")
    assert acc_resp.status_code == 200
    assert acc_resp.data["status"] == "ACCEPTED"

    app_final = rec_client.get(f"/api/v1/applications/{app_id}/")
    assert app_final.data["status"] == "HIRED"

    # 8. Dashboard & Analytics reflect real hired state + Exports work
    dash = rec_client.get("/api/v1/analytics/dashboard/")
    assert dash.status_code == 200
    assert dash.data["kpis"]["candidates_hired"] == 1
    assert dash.data["kpis"]["total_applications"] == 1

    csv_resp = rec_client.get("/api/v1/analytics/export/?export_format=csv")
    assert csv_resp.status_code == 200
    assert b"candidates_hired" in csv_resp.content

    xlsx_resp = rec_client.get("/api/v1/analytics/export/?export_format=xlsx")
    assert xlsx_resp.status_code == 200
    assert xlsx_resp.content[:2] == b"PK"

    pdf_resp = rec_client.get("/api/v1/analytics/export/?export_format=pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.content[:4] == b"%PDF"

    # 9. Audit logs recorded lifecycle
    audits = api.get("/api/v1/audit/")
    assert audits.status_code == 200
    assert audits.data["count"] >= 5
