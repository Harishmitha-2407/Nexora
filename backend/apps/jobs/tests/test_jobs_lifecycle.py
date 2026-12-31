import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_job_lifecycle_and_public_visibility():
    client = APIClient()
    client.post(
        "/api/v1/auth/register/company/",
        {
            "email": "hr@acme.com",
            "password": "StrongPassword!123",
            "full_name": "HR Acme",
            "company_name": "Acme Corp",
        },
        format="json",
    )
    token = client.post(
        "/api/v1/auth/login/",
        {"email": "hr@acme.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    create_resp = client.post(
        "/api/v1/jobs/",
        {
            "title": "Backend Engineer",
            "description": "Django and PostgreSQL developer",
            "required_skills": ["Python", "PostgreSQL"],
            "preferred_skills": ["Docker"],
            "min_experience": "2.0",
            "max_experience": "5.0",
            "location": "Remote",
        },
        format="json",
    )
    assert create_resp.status_code == 201
    job_id = create_resp.data["id"]
    slug = create_resp.data["slug"]

    # Draft job must NOT appear on public listings
    anon = APIClient()
    pub_before = anon.get("/api/v1/jobs/public/")
    assert pub_before.status_code == 200
    assert pub_before.data["count"] == 0

    # Publish job
    pub_action = client.post(f"/api/v1/jobs/{job_id}/publish/")
    assert pub_action.status_code == 200
    assert pub_action.data["status"] == "PUBLISHED"

    # Public listing now shows published job
    pub_after = anon.get(f"/api/v1/jobs/public/{slug}/")
    assert pub_after.status_code == 200
    assert pub_after.data["title"] == "Backend Engineer"

    # Duplicate job creates a DRAFT copy
    dup = client.post(f"/api/v1/jobs/{job_id}/duplicate/")
    assert dup.status_code == 201
    assert dup.data["status"] == "DRAFT"
    assert "(Copy)" in dup.data["title"]

    # Pause -> Close -> Reopen
    assert client.post(f"/api/v1/jobs/{job_id}/pause/").data["status"] == "PAUSED"
    assert client.post(f"/api/v1/jobs/{job_id}/close/").data["status"] == "CLOSED"
    assert client.post(f"/api/v1/jobs/{job_id}/reopen/").data["status"] == "PUBLISHED"
