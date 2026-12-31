import pytest
from django.core.management import call_command
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_nexora_networking_social_communities_messaging_career_ai_and_moderation():
    call_command("seed_data")
    c1 = APIClient()
    c2 = APIClient()

    # Register Professional & Fresher members
    r1 = c1.post(
        "/api/v1/auth/register/member/",
        {
            "email": "pro@nexora.test",
            "password": "StrongPassword!123",
            "full_name": "Neha Pro",
            "role_code": "PROFESSIONAL",
            "consent_data_processing": True,
        },
        format="json",
    )
    assert r1.status_code == 201
    assert r1.data["user"]["role_code"] == "PROFESSIONAL"

    r2 = c2.post(
        "/api/v1/auth/register/member/",
        {
            "email": "fresher@nexora.test",
            "password": "StrongPassword!123",
            "full_name": "Karan Fresher",
            "role_code": "STUDENT_FRESHER",
            "consent_data_processing": True,
        },
        format="json",
    )
    assert r2.status_code == 201
    assert r2.data["user"]["role_code"] == "STUDENT_FRESHER"
    u2_id = r2.data["user"]["id"]

    t1 = c1.post(
        "/api/v1/auth/login/",
        {"email": "pro@nexora.test", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    c1.credentials(HTTP_AUTHORIZATION=f"Bearer {t1}")

    t2 = c2.post(
        "/api/v1/auth/login/",
        {"email": "fresher@nexora.test", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    c2.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}")

    # Onboarding & Career Readiness
    assert c2.post(
        "/api/v1/auth/onboarding/",
        {"career_goal": "Full Stack Engineer", "headline": "CS Graduate", "is_fresher": True},
        format="json",
    ).status_code == 200
    c2.patch("/api/v1/candidates/me/", {"skill_names": ["Python", "Django", "Git"]}, format="json")
    readiness = c2.get("/api/v1/profiles/readiness/")
    assert readiness.status_code == 200
    assert 0 <= readiness.data["overall_score"] <= 100

    # Connection request & acceptance
    conn_req = c1.post("/api/v1/networking/connections/", {"receiver": u2_id}, format="json")
    assert conn_req.status_code == 201
    conn_id = conn_req.data["id"]
    assert c2.post(f"/api/v1/networking/connections/{conn_id}/accept/").status_code == 200

    # Public passport view records profile view
    passport = c1.get(f"/api/v1/profiles/u/{u2_id}/")
    assert passport.status_code == 200
    assert len(c2.get("/api/v1/profiles/views/").data) >= 1

    # Career Passport Photo, Cover Banner, Frame & Tagline Studio API
    import io
    from PIL import Image
    from django.core.files.uploadedfile import SimpleUploadedFile

    buf_p = io.BytesIO()
    Image.new("RGB", (64, 64), (15, 23, 42)).save(buf_p, format="PNG")
    buf_c = io.BytesIO()
    Image.new("RGB", (120, 40), (79, 70, 229)).save(buf_c, format="PNG")
    assert (
        c2.post(
            "/api/v1/profiles/me/photo/",
            {"photo": SimpleUploadedFile("portrait.png", buf_p.getvalue(), content_type="image/png")},
            format="multipart",
        ).status_code
        == 200
    )
    assert (
        c2.post(
            "/api/v1/profiles/me/cover/",
            {"cover": SimpleUploadedFile("banner.png", buf_c.getvalue(), content_type="image/png")},
            format="multipart",
        ).status_code
        == 200
    )
    brand_resp = c2.patch(
        "/api/v1/profiles/me/branding/",
        {"profile_frame": "OPEN_TO_WORK", "profile_tagline": "#OPEN TO WORK"},
        format="json",
    )
    assert brand_resp.status_code == 200
    assert brand_resp.data["profile_frame"] == "OPEN_TO_WORK"
    assert brand_resp.data["profile_tagline"] == "#OPEN TO WORK"
    assert c1.get(f"/api/v1/profiles/u/{u2_id}/photo/").status_code == 200
    assert c1.get(f"/api/v1/profiles/u/{u2_id}/cover/").status_code == 200

    # Inline Career Passport CRUD across About, Skills, Experience, Project, Education, Certification
    assert (
        c2.patch(
            "/api/v1/profiles/me/passport/",
            {
                "summary": "Backend & AI Engineer",
                "career_objective": "Build reliable scalable platforms",
                "skill_items": [{"name": "Python", "proficiency_level": "EXPERT"}],
                "languages": ["English", "Tamil"],
            },
            format="json",
        ).status_code
        == 200
    )
    exp_r = c2.post(
        "/api/v1/profiles/me/experiences/",
        {"job_title": "SDE Intern", "company_name": "NovaTech AI"},
        format="json",
    )
    assert exp_r.status_code == 201
    proj_r = c2.post(
        "/api/v1/profiles/me/projects/",
        {"title": "NEXORA Engine", "description": "Semantic matching pipeline"},
        format="json",
    )
    assert proj_r.status_code == 201
    edu_r = c2.post(
        "/api/v1/profiles/me/educations/",
        {"institution": "Anna University", "degree": "B.E. CSE"},
        format="json",
    )
    assert edu_r.status_code == 201
    cert_r = c2.post(
        "/api/v1/profiles/me/certifications/",
        {"name": "AWS Cloud Practitioner", "issuing_organization": "AWS"},
        format="json",
    )
    assert cert_r.status_code == 201

    # Social post, poll, reaction, comment, bookmark, feed
    post_resp = c1.post(
        "/api/v1/social/posts/",
        {
            "post_type": "POLL",
            "content": "Which stack are you building with in 2026? #Python #React",
            "poll_option_texts": ["Django + React", "FastAPI + Next.js"],
        },
        format="json",
    )
    assert post_resp.status_code == 201
    post_id = post_resp.data["id"]
    opt_id = post_resp.data["poll_options"][0]["id"]
    assert c2.post(f"/api/v1/social/posts/{post_id}/vote-poll/", {"option_id": opt_id}, format="json").status_code == 200
    assert c2.post(f"/api/v1/social/posts/{post_id}/react/", {"kind": "INSIGHTFUL"}, format="json").status_code == 200
    assert c2.post(f"/api/v1/social/posts/{post_id}/comments/", {"content": "Django + React!"}, format="json").status_code == 201
    assert c2.post(f"/api/v1/social/posts/{post_id}/bookmark/").status_code == 200
    assert len(c2.get("/api/v1/social/posts/feed/").data["results"]) >= 1

    # Communities & Events
    grp = c1.post(
        "/api/v1/communities/groups/",
        {"name": "Backend Systems Guild", "description": "Distributed systems", "category": "Backend"},
        format="json",
    )
    assert grp.status_code == 201
    grp_id = grp.data["id"]
    assert c2.post(f"/api/v1/communities/groups/{grp_id}/join/").status_code == 200
    assert c2.post(
        f"/api/v1/communities/groups/{grp_id}/posts/",
        {"title": "PostgreSQL Indexing", "content": "Always index tenant foreign keys."},
        format="json",
    ).status_code == 201

    # Career Events RBAC: Company Admin creates, Candidate/Student applies, roles strictly enforced
    ev_admin_client = APIClient()
    admin_reg = ev_admin_client.post(
        "/api/v1/auth/register/company/",
        {
            "email": "evadmin@novatech.local",
            "password": "StrongPassword!123",
            "full_name": "Event Admin",
            "company_name": "NovaEvents Org",
        },
        format="json",
    )
    assert admin_reg.status_code == 201
    ev_admin_tok = ev_admin_client.post(
        "/api/v1/auth/login/",
        {"email": "evadmin@novatech.local", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    ev_admin_client.credentials(HTTP_AUTHORIZATION=f"Bearer {ev_admin_tok}")

    # Student/Candidate cannot create a career event (403)
    forbidden_ev = c2.post(
        "/api/v1/communities/events/",
        {
            "title": "Unauthorized Event",
            "event_type": "WORKSHOP",
            "starts_at": "2027-01-10T10:00:00Z",
            "ends_at": "2027-01-10T12:00:00Z",
        },
        format="json",
    )
    assert forbidden_ev.status_code == 403

    # Company Admin creates career event (201)
    created_ev = ev_admin_client.post(
        "/api/v1/communities/events/",
        {
            "title": "Campus AI Workshop 2027",
            "event_type": "WORKSHOP",
            "starts_at": "2027-01-10T10:00:00Z",
            "ends_at": "2027-01-10T12:00:00Z",
            "location": "Online Webinar",
        },
        format="json",
    )
    assert created_ev.status_code == 201
    ev_id = created_ev.data["id"]

    # Admin cannot apply/register for events (403)
    assert ev_admin_client.post(f"/api/v1/communities/events/{ev_id}/register/").status_code == 403

    # Student/Candidate applies cleanly (200) and Admin views applicant list
    assert c2.post(f"/api/v1/communities/events/{ev_id}/register/").status_code == 200
    att_resp = ev_admin_client.get(f"/api/v1/communities/events/{ev_id}/attendees/")
    assert att_resp.status_code == 200
    assert len(att_resp.data) == 1
    assert att_resp.data[0]["user_id"] == str(u2_id)

    # Real-time Chat Conversation REST persistence, contacts, unread_count & attachments
    from django.core.files.uploadedfile import SimpleUploadedFile

    contacts_resp = c1.get("/api/v1/messaging/conversations/contacts/?q=Karan")
    assert contacts_resp.status_code == 200
    assert any(p["id"] == str(u2_id) for p in contacts_resp.data)

    conv = c1.post("/api/v1/messaging/conversations/", {"recipient_id": u2_id}, format="json")
    assert conv.status_code == 201
    conv_id = conv.data["id"]
    msg = c1.post(f"/api/v1/messaging/conversations/{conv_id}/messages/", {"body": "Welcome to NEXORA!"}, format="json")
    assert msg.status_code == 201
    attach_msg = c1.post(
        f"/api/v1/messaging/conversations/{conv_id}/messages/",
        {
            "body": "Notes attached",
            "attachment": SimpleUploadedFile("notes.txt", b"NEXORA notes", content_type="text/plain"),
        },
        format="multipart",
    )
    assert attach_msg.status_code == 201
    assert attach_msg.data["has_attachment"] is True
    assert attach_msg.data["attachment_name"] == "notes.txt"

    convs_before_read = c2.get("/api/v1/messaging/conversations/")
    assert convs_before_read.status_code == 200
    assert convs_before_read.data["results"][0]["unread_count"] == 2
    dl_attach = c2.get(f"/api/v1/messaging/conversations/{conv_id}/attachments/{attach_msg.data['id']}/")
    assert dl_attach.status_code == 200

    assert c2.post(f"/api/v1/messaging/conversations/{conv_id}/read/").status_code == 200
    convs_after_read = c2.get("/api/v1/messaging/conversations/")
    assert convs_after_read.data["results"][0]["unread_count"] == 0

    # Company Discovery, Reviews & Salary Insights
    comp_detail = c2.get("/api/v1/companies/discover/novatech-ai/")
    assert comp_detail.status_code == 200
    rev = c2.post(
        "/api/v1/companies/discover/novatech-ai/reviews/",
        {"rating": 5, "title": "Great engineering", "pros": "Strong mentorship"},
        format="json",
    )
    assert rev.status_code == 201
    sal = c2.get("/api/v1/companies/discover/novatech-ai/salary-insights/")
    assert sal.status_code == 200
    assert sal.data["sample_size"] >= 3

    # Career AI: Assistant, Skill Gap, Roadmap, Mock Interview, Resume Studio PDF, Challenges
    ai_chat = c2.post("/api/v1/career-ai/assistant/", {"message": "How do I prepare for a Python backend interview?"}, format="json")
    assert ai_chat.status_code == 201
    assert ai_chat.data["messages"][-1]["provider"] == "nexora_career_coach"

    gap = c2.post("/api/v1/career-ai/skill-gap/", {"target_role": "Full Stack Engineer"}, format="json")
    assert gap.status_code == 201
    assert "React.js" in gap.data["missing_skills"]

    roadmap = c2.post("/api/v1/career-ai/roadmaps/", {"career_goal": "Full Stack Engineer"}, format="json")
    assert roadmap.status_code == 201
    ms_id = roadmap.data["milestones"][0]["id"]
    assert c2.post(f"/api/v1/career-ai/roadmaps/{roadmap.data['id']}/milestones/{ms_id}/toggle/").status_code == 200

    mock = c2.post("/api/v1/career-ai/mock-interviews/", {"target_role": "Backend Engineer", "interview_type": "TECHNICAL"}, format="json")
    assert mock.status_code == 201
    q_id = mock.data["questions"][0]["id"]
    assert c2.post(
        f"/api/v1/career-ai/mock-interviews/{mock.data['id']}/questions/{q_id}/answer/",
        {"answer": "I chose PostgreSQL with indexed foreign keys because it reduced query latency by 45% and verified with Pytest."},
        format="json",
    ).status_code == 200

    studio = c2.post(
        "/api/v1/resumes/studio/",
        {
            "title": "Karan Backend Resume",
            "template_name": "FRESHER_PORTFOLIO",
            "target_role": "Backend Engineer",
            "content_json": {
                "full_name": "Karan Fresher",
                "summary": "Aspiring Python & Django developer",
                "skills": ["Python", "Django", "Git"],
            },
        },
        format="json",
    )
    assert studio.status_code == 201
    pdf_dl = c2.get(f"/api/v1/resumes/studio/{studio.data['id']}/export-pdf/")
    assert pdf_dl.status_code == 200
    assert pdf_dl.content[:4] == b"%PDF"

    # Moderation report + Super Admin resolution
    rep = c2.post(
        "/api/v1/moderation/reports/",
        {"target_type": "POST", "target_id": post_id, "reason": "Spam check test"},
        format="json",
    )
    assert rep.status_code == 201

    sa_client = APIClient()
    sa_tok = sa_client.post(
        "/api/v1/auth/login/",
        {"email": "superadmin@smartats.local", "password": "Admin@12345"},
        format="json",
    ).data["access"]
    sa_client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")
    assert sa_client.post(
        f"/api/v1/moderation/reports/{rep.data['id']}/act/",
        {"action_type": "DISMISS", "notes": "Reviewed and cleared."},
        format="json",
    ).status_code == 200
