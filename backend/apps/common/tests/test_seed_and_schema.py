import pytest
from django.core.management import call_command
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_seed_data_and_openapi_schema():
    call_command("seed_data")
    client = APIClient()

    # OpenAPI schema generates cleanly
    schema_resp = client.get("/api/schema/")
    assert schema_resp.status_code == 200

    # Public seeded jobs are visible
    pub_resp = client.get("/api/v1/jobs/public/")
    assert pub_resp.status_code == 200
    assert pub_resp.data["count"] >= 3

    # Seeded recruiter can log in and query analytics
    login_resp = client.post(
        "/api/v1/auth/login/",
        {"email": "recruiter@smartats.local", "password": "Demo@12345"},
        format="json",
    )
    assert login_resp.status_code == 200
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")
    dash = client.get("/api/v1/analytics/dashboard/")
    assert dash.status_code == 200
    assert dash.data["kpis"]["active_jobs"] >= 3
