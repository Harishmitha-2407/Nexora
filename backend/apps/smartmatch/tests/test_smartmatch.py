from decimal import Decimal
import pytest
from django.utils import timezone
from rest_framework.test import APIClient
from apps.accounts.models import Role, RoleChoices, User
from apps.candidates.models import CandidateProfile, CandidateSkill, ConsentRecord
from apps.companies.models import Company, CompanyMembership
from apps.jobs.models import Job, JobSkill
from apps.notifications.models import EmailDeliveryLog, Notification
from apps.profiles.models import ProfilePrivacySetting
from apps.smartmatch.models import (
    CandidateJobPreference,
    CandidateRecommendation,
    JobRecommendation,
    MatchingTaskLog,
    SmartMatchNotification,
)
from apps.smartmatch.services import (
    recompute_recommendations_for_candidate,
    recompute_recommendations_for_job,
)


def _make_user(email: str, role_code: str, full_name: str = "Test User") -> User:
    Role.objects.get_or_create(code=role_code, defaults={"name": role_code})
    user = User.objects.create_user(email=email, password="StrongPassword123!", full_name=full_name)
    user.role_code = role_code
    user.is_verified = True
    user.save()
    return user


def _make_company_recruiter(email: str, company_name: str):
    user = _make_user(email, RoleChoices.RECRUITER, full_name=f"Recruiter {company_name}")
    company = Company.objects.create(
        name=company_name,
        slug=f"{company_name.lower().replace(' ', '-')}-{user.id.hex[:6]}",
        industry="Software",
        location="Bengaluru, India",
    )
    CompanyMembership.objects.create(
        company=company, user=user, role_code=RoleChoices.RECRUITER, is_active=True
    )
    return user, company


@pytest.mark.django_db(transaction=True)
class TestNexoraSmartMatch:
    def test_scenario_1_and_5_candidate_profile_and_skill_update_recalculation(self):
        recruiter, company = _make_company_recruiter("rec1@acme.local", "Acme Cloud")
        published_job = Job.objects.create(
            company=company,
            recruiter=recruiter,
            created_by=recruiter,
            title="Python Full Stack Developer",
            slug="python-fullstack-dev-1",
            description="Build Django backend APIs and React UI backed by PostgreSQL.",
            min_experience=1,
            max_experience=5,
            location="Bengaluru",
            work_mode=Job.WorkModeChoices.HYBRID,
            status=Job.StatusChoices.PUBLISHED,
            published_at=timezone.now(),
        )
        for s in ["Python", "Django", "React", "PostgreSQL"]:
            JobSkill.objects.create(job=published_job, name=s, canonical_name=s, is_required=True)

        closed_job = Job.objects.create(
            company=company,
            recruiter=recruiter,
            created_by=recruiter,
            title="Closed Legacy Role",
            slug="closed-legacy-role",
            description="Python role that is closed.",
            status=Job.StatusChoices.CLOSED,
        )
        JobSkill.objects.create(job=closed_job, name="Python", canonical_name="Python", is_required=True)

        cand_user = _make_user("cand1@nexora.local", RoleChoices.CANDIDATE, "Asha Nair")
        profile = CandidateProfile.objects.create(
            user=cand_user,
            full_name="Asha Nair",
            email=cand_user.email,
            location="Bengaluru",
            preferred_work_mode="HYBRID",
            total_experience_years=Decimal("2.5"),
        )
        for s in ["Python", "Django", "PostgreSQL"]:
            CandidateSkill.objects.create(candidate=profile, name=s, canonical_name=s)

        count = recompute_recommendations_for_candidate(str(profile.id), notify=True)
        assert count == 1
        assert not JobRecommendation.objects.filter(candidate=profile, job=closed_job).exists()

        rec = JobRecommendation.objects.get(candidate=profile, job=published_job)
        initial_score = float(rec.match_score)
        assert "React.js" in rec.missing_skills
        assert {"Python", "Django", "PostgreSQL"}.issubset(set(rec.matching_skills))

        # Scenario 5: Adding React triggers recalculation via API
        client = APIClient()
        client.force_authenticate(user=cand_user)
        resp = client.patch(
            "/api/v1/candidates/me/",
            {"skill_names": ["Python", "Django", "PostgreSQL", "React"]},
            format="json",
        )
        assert resp.status_code == 200
        rec.refresh_from_db()
        assert float(rec.match_score) > initial_score
        assert "React.js" in rec.matching_skills
        assert rec.missing_skills == []
        assert MatchingTaskLog.objects.filter(status="COMPLETED").exists()

    def test_scenario_2_3_6_7_job_publish_notifications_preferences_and_dedup(self):
        recruiter, company = _make_company_recruiter("rec2@beta.local", "Beta Labs")
        cand_user = _make_user("cand2@nexora.local", RoleChoices.CANDIDATE, "Vikram Rao")
        profile = CandidateProfile.objects.create(
            user=cand_user,
            full_name="Vikram Rao",
            email=cand_user.email,
            location="Chennai",
            preferred_work_mode="REMOTE",
            total_experience_years=Decimal("3.0"),
        )
        for s in ["Python", "Django", "React", "PostgreSQL"]:
            CandidateSkill.objects.create(candidate=profile, name=s, canonical_name=s)
        ConsentRecord.objects.create(
            candidate=profile, consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL, granted=True
        )
        CandidateJobPreference.objects.create(
            user=cand_user,
            min_relevance_threshold=40,
            in_app_notifications=True,
            email_notifications=True,
            instant_alerts=True,
        )

        client = APIClient()
        client.force_authenticate(user=recruiter)
        create_resp = client.post(
            "/api/v1/jobs/",
            {
                "title": "Python Full Stack Developer",
                "description": "Python Django React PostgreSQL developer.",
                "location": "Chennai",
                "work_mode": "REMOTE",
                "min_experience": 1,
                "max_experience": 6,
                "required_skills": ["Python", "Django", "React", "PostgreSQL"],
                "status": "DRAFT",
            },
            format="json",
        )
        assert create_resp.status_code == 201
        job_id = create_resp.data["id"]

        pub_resp = client.post(f"/api/v1/jobs/{job_id}/publish/")
        assert pub_resp.status_code == 200

        # Scenario 2 & 3: Candidate & Recruiter recommendations + notifications created
        assert JobRecommendation.objects.filter(candidate=profile, job_id=job_id).exists()
        assert CandidateRecommendation.objects.filter(candidate=profile, job_id=job_id).exists()
        assert Notification.objects.filter(user=cand_user, category=Notification.CategoryChoices.AI_MATCH).count() == 1
        assert EmailDeliveryLog.objects.filter(recipient_email=cand_user.email).count() == 1

        # Scenario 7: Re-running recompute without meaningful delta does NOT send duplicate notifications
        recompute_recommendations_for_job(str(job_id), notify=True)
        assert Notification.objects.filter(user=cand_user, category=Notification.CategoryChoices.AI_MATCH).count() == 1
        assert SmartMatchNotification.objects.filter(user=cand_user, job_id=job_id).count() == 2  # 1 in-app + 1 email

        # Scenario 6: Disable email notifications -> new matching job triggers in-app only, no email
        cand_client = APIClient()
        cand_client.force_authenticate(user=cand_user)
        pref_resp = cand_client.put(
            "/api/v1/smartmatch/preferences/",
            {"email_notifications": False, "in_app_notifications": True, "min_relevance_threshold": 40},
            format="json",
        )
        assert pref_resp.status_code == 200

        job2_resp = client.post(
            "/api/v1/jobs/",
            {
                "title": "Senior Django Architect",
                "description": "Django PostgreSQL Python architecture.",
                "location": "Chennai",
                "work_mode": "REMOTE",
                "required_skills": ["Python", "Django", "PostgreSQL"],
                "status": "PUBLISHED",
            },
            format="json",
        )
        assert job2_resp.status_code == 201
        assert Notification.objects.filter(user=cand_user, category=Notification.CategoryChoices.AI_MATCH).count() == 2
        assert EmailDeliveryLog.objects.filter(recipient_email=cand_user.email).count() == 1

    def test_scenario_4_8_10_privacy_isolation_recruiter_actions_alerts_and_read(self):
        rec1, comp1 = _make_company_recruiter("rec_a@alpha.local", "Alpha Systems")
        rec2, _comp2 = _make_company_recruiter("rec_b@gamma.local", "Gamma Systems")

        job = Job.objects.create(
            company=comp1,
            recruiter=rec1,
            created_by=rec1,
            title="Backend Python Engineer",
            slug="backend-python-alpha",
            description="Python Django PostgreSQL backend.",
            status=Job.StatusChoices.PUBLISHED,
            published_at=timezone.now(),
        )
        JobSkill.objects.create(job=job, name="Python", canonical_name="Python", is_required=True)

        # Public consented candidate vs Private candidate
        public_user = _make_user("pub@nexora.local", RoleChoices.CANDIDATE, "Public Talent")
        pub_profile = CandidateProfile.objects.create(
            user=public_user, full_name="Public Talent", email=public_user.email
        )
        CandidateSkill.objects.create(candidate=pub_profile, name="Python", canonical_name="Python")
        ConsentRecord.objects.create(
            candidate=pub_profile, consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL, granted=True
        )

        private_user = _make_user("priv@nexora.local", RoleChoices.CANDIDATE, "Private Talent")
        priv_profile = CandidateProfile.objects.create(
            user=private_user, full_name="Private Talent", email=private_user.email
        )
        CandidateSkill.objects.create(candidate=priv_profile, name="Python", canonical_name="Python")
        ProfilePrivacySetting.objects.create(
            user=private_user,
            profile_visibility=ProfilePrivacySetting.VisibilityChoices.PRIVATE,
            allow_recruiter_discovery=False,
        )

        recompute_recommendations_for_job(str(job.id), notify=True)
        assert CandidateRecommendation.objects.filter(job=job, candidate=pub_profile).exists()
        assert not CandidateRecommendation.objects.filter(job=job, candidate=priv_profile).exists()

        # Recruiter 1 sees public candidate WITHOUT exposing private email (no RECRUITER_CONTACT consent)
        r1_client = APIClient()
        r1_client.force_authenticate(user=rec1)
        list_resp = r1_client.get(f"/api/v1/recruiter/smartmatch/jobs/{job.id}/candidates/")
        assert list_resp.status_code == 200
        results = list_resp.data["results"]
        assert len(results) == 1
        assert str(results[0]["candidate"]) == str(pub_profile.id)
        assert results[0]["candidate_email"] is None

        # Shortlist action persists & records audit
        shortlist_resp = r1_client.post(f"/api/v1/recruiter/smartmatch/candidates/{results[0]['id']}/shortlist/")
        assert shortlist_resp.status_code == 200
        assert shortlist_resp.data["status"] == "SHORTLISTED"

        # Recruiter 2 from Gamma cannot inspect Alpha's job candidates (tenant isolation)
        r2_client = APIClient()
        r2_client.force_authenticate(user=rec2)
        iso_resp = r2_client.get(f"/api/v1/recruiter/smartmatch/jobs/{job.id}/candidates/")
        assert iso_resp.status_code == 200
        assert iso_resp.data["results"] == []

        # Alerts CRUD + pause/resume + PATCH notification read
        c_client = APIClient()
        c_client.force_authenticate(user=public_user)
        alert_resp = c_client.post(
            "/api/v1/smartmatch/alerts/",
            {"name": "Python Jobs", "keywords": "Python", "min_relevance_threshold": 60},
            format="json",
        )
        assert alert_resp.status_code == 201
        alert_id = alert_resp.data["id"]
        assert c_client.post(f"/api/v1/smartmatch/alerts/{alert_id}/pause/").data["is_paused"] is True
        assert c_client.post(f"/api/v1/smartmatch/alerts/{alert_id}/resume/").data["is_paused"] is False

        # Candidate can mark notification read via PATCH
        notif = Notification.objects.filter(user=rec1).first()
        assert notif is not None
        read_resp = r1_client.patch(f"/api/v1/notifications/{notif.id}/read/")
        assert read_resp.status_code == 200
        assert read_resp.data["is_read"] is True

    def test_recruiter_smartmatch_pipeline_and_invite_privacy_actions(self):
        from apps.applications.models import Application

        recruiter, company = _make_company_recruiter("rec3@delta.local", "Delta AI")
        job = Job.objects.create(
            company=company,
            recruiter=recruiter,
            created_by=recruiter,
            title="ML Platform Engineer",
            slug="ml-platform-delta",
            description="Python Django ML pipelines.",
            status=Job.StatusChoices.PUBLISHED,
            published_at=timezone.now(),
        )
        JobSkill.objects.create(job=job, name="Python", canonical_name="Python", is_required=True)

        # Candidate 1: TALENT_POOL only (no RECRUITER_CONTACT consent)
        no_contact_user = _make_user("nocontact@nexora.local", RoleChoices.CANDIDATE, "Private Contact")
        no_contact_prof = CandidateProfile.objects.create(
            user=no_contact_user, full_name="Private Contact", email=no_contact_user.email
        )
        CandidateSkill.objects.create(candidate=no_contact_prof, name="Python", canonical_name="Python")
        ConsentRecord.objects.create(
            candidate=no_contact_prof, consent_type=ConsentRecord.ConsentTypeChoices.TALENT_POOL, granted=True
        )

        # Candidate 2: Applied & already in INTERVIEW_SCHEDULED stage + has RECRUITER_CONTACT
        applied_user = _make_user("applied@nexora.local", RoleChoices.CANDIDATE, "Applied Candidate")
        applied_prof = CandidateProfile.objects.create(
            user=applied_user, full_name="Applied Candidate", email=applied_user.email
        )
        CandidateSkill.objects.create(candidate=applied_prof, name="Python", canonical_name="Python")
        ConsentRecord.objects.create(
            candidate=applied_prof, consent_type=ConsentRecord.ConsentTypeChoices.RECRUITER_CONTACT, granted=True
        )
        Application.objects.create(
            candidate=applied_prof,
            job=job,
            status=Application.StatusChoices.INTERVIEW_SCHEDULED,
        )

        recompute_recommendations_for_job(str(job.id), notify=False)
        rec_no_contact = CandidateRecommendation.objects.get(job=job, candidate=no_contact_prof)
        rec_applied = CandidateRecommendation.objects.get(job=job, candidate=applied_prof)

        client = APIClient()
        client.force_authenticate(user=recruiter)

        # List exposes can_invite & application_status accurately
        listed = client.get(f"/api/v1/recruiter/smartmatch/jobs/{job.id}/candidates/").data["results"]
        by_id = {row["id"]: row for row in listed}
        assert by_id[str(rec_no_contact.id)]["can_invite"] is False
        assert by_id[str(rec_applied.id)]["has_applied"] is True
        assert by_id[str(rec_applied.id)]["application_status"] == Application.StatusChoices.INTERVIEW_SCHEDULED

        # Invite without RECRUITER_CONTACT returns 403 privacy protection
        inv_blocked = client.post(f"/api/v1/recruiter/smartmatch/candidates/{rec_no_contact.id}/invite/")
        assert inv_blocked.status_code == 403

        # Grant RECRUITER_CONTACT -> invite succeeds
        ConsentRecord.objects.create(
            candidate=no_contact_prof, consent_type=ConsentRecord.ConsentTypeChoices.RECRUITER_CONTACT, granted=True
        )
        inv_ok = client.post(f"/api/v1/recruiter/smartmatch/candidates/{rec_no_contact.id}/invite/")
        assert inv_ok.status_code == 200
        assert inv_ok.data["status"] == "INVITED"

        # move-to-pipeline on already INTERVIEW_SCHEDULED candidate succeeds idempotently without downgrading
        move_ok = client.post(f"/api/v1/recruiter/smartmatch/candidates/{rec_applied.id}/move-to-pipeline/")
        assert move_ok.status_code == 200
        assert move_ok.data["application_status"] == Application.StatusChoices.INTERVIEW_SCHEDULED
