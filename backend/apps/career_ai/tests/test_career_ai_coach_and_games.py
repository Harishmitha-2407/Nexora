import pytest
from django.test import override_settings
from rest_framework.test import APIClient
from apps.accounts.models import Role, RoleChoices, User


@pytest.mark.django_db
@override_settings(LLM_PROVIDER="none", LLM_API_KEY="")
def test_career_ai_dsa_nlp_guidance_and_brain_games_persistence():
    Role.objects.get_or_create(code=RoleChoices.CANDIDATE, defaults={"name": "Candidate"})
    user = User.objects.create_user(
        email="learner@nexora.local",
        password="StrongPassword123!",
        full_name="Harishmitha M",
    )
    user.role_code = RoleChoices.CANDIDATE
    user.is_verified = True
    user.save()

    client = APIClient()
    client.force_authenticate(user=user)

    # DSA prompt returns structured roadmap without raw debug text
    dsa_resp = client.post(
        "/api/v1/career-ai/assistant/",
        {"message": "from where to start the dsa concepts to reach a high career growth using that"},
        format="json",
    )
    assert dsa_resp.status_code == 201
    conv_id = dsa_resp.data["id"]
    dsa_reply = dsa_resp.data["messages"][-1]["content"]
    assert "DSA Learning Roadmap" in dsa_reply
    assert "Dynamic Programming" in dsa_reply
    assert "Profile context considered:" not in dsa_reply

    # Follow-up NLP prompt in the same conversation
    nlp_resp = client.post(
        "/api/v1/career-ai/assistant/",
        {"message": "what are the concepts are there in NLP", "conversation_id": conv_id},
        format="json",
    )
    assert nlp_resp.status_code == 201
    assert len(nlp_resp.data["messages"]) == 4
    nlp_reply = nlp_resp.data["messages"][-1]["content"]
    assert "Natural Language Processing (NLP)" in nlp_reply
    assert "Transformers" in nlp_reply

    # Specific technical & role questions return exact topic answers, not generic boilerplate
    for q_text, expected_phrase in [
        ("tell me some about role of data engineer", "Data Engineer Role"),
        ("What is overfitting in machine learning?", "Overfitting"),
        ("Explain SQL JOIN types", "INNER JOIN"),
        ("Difference between list and tuple in Python", "List vs Tuple"),
        ("How does Docker differ from a VM?", "Docker Containers vs VMs"),
    ]:
        r = client.post("/api/v1/career-ai/assistant/", {"message": q_text}, format="json")
        assert r.status_code == 201
        assert expected_phrase in r.data["messages"][-1]["content"]

    # Brain Games attempt recording & stats aggregation
    g1 = client.post(
        "/api/v1/career-ai/brain-games/",
        {
            "game_type": "PINPOINT",
            "puzzle_id": "pin-git",
            "puzzle_title": "Round 1 · Version Control",
            "solved": True,
            "score": 85,
            "attempts_used": 2,
            "time_seconds": 18,
        },
        format="json",
    )
    assert g1.status_code == 201

    stats = client.get("/api/v1/career-ai/brain-games/")
    assert stats.status_code == 200
    assert stats.data["total_solved"] == 1
    assert stats.data["best_score"] == 85
    assert stats.data["my_rank"] == 1
    assert len(stats.data["leaderboard"]) >= 1
    assert stats.data["leaderboard"][0]["is_me"] is True
    assert "pin-git" in stats.data["solved_puzzle_ids"]
    assert stats.data["streak"]["current_streak"] == 1
    assert stats.data["streak"]["played_today"] is True


@pytest.mark.django_db
def test_brain_games_streak_and_missed_day_notification():
    from datetime import timedelta
    from django.utils import timezone
    from apps.career_ai.models import BrainGameAttempt
    from apps.career_ai.tasks import send_missed_brain_game_streak_reminders
    from apps.notifications.models import Notification

    Role.objects.get_or_create(code=RoleChoices.CANDIDATE, defaults={"name": "Candidate"})
    user = User.objects.create_user(
        email="streaker@nexora.local",
        password="StrongPassword123!",
        full_name="Streak Tester",
    )
    user.role_code = RoleChoices.CANDIDATE
    user.is_verified = True
    user.save()

    now = timezone.now()
    a1 = BrainGameAttempt.objects.create(
        user=user,
        game_type="MEMORY_MATRIX",
        puzzle_id="mem-1",
        puzzle_title="Memory Level 2",
        solved=True,
        score=120,
    )
    a2 = BrainGameAttempt.objects.create(
        user=user,
        game_type="CODE_BREAKER",
        puzzle_id="cb-1",
        puzzle_title="Wordle: REACT",
        solved=True,
        score=90,
    )
    BrainGameAttempt.objects.filter(id=a1.id).update(created_at=now - timedelta(days=2))
    BrainGameAttempt.objects.filter(id=a2.id).update(created_at=now - timedelta(days=1))

    # User played 2 days ago and yesterday, NOT today -> task sends 1 reminder
    result = send_missed_brain_game_streak_reminders()
    assert result["reminders_dispatched"] == 1
    notifs = Notification.objects.filter(user=user)
    assert notifs.count() == 1
    assert "2-day Brain Games streak" in notifs.first().title

    # Calling again same day is idempotent (no duplicate notification)
    result_dup = send_missed_brain_game_streak_reminders()
    assert result_dup["reminders_dispatched"] == 0
    assert Notification.objects.filter(user=user).count() == 1

    # Inspect API reflects savable 2-day streak & weekly activity strip
    client = APIClient()
    client.force_authenticate(user=user)
    stats = client.get("/api/v1/career-ai/brain-games/")
    assert stats.status_code == 200
    assert stats.data["streak"]["current_streak"] == 2
    assert stats.data["streak"]["longest_streak"] == 2
    assert stats.data["streak"]["played_today"] is False
    assert stats.data["streak"]["streak_at_risk"] is True
    assert len(stats.data["streak"]["weekly_activity"]) == 7

    # Playing today increments streak to 3 and clears risk
    post_resp = client.post(
        "/api/v1/career-ai/brain-games/",
        {
            "game_type": "SPEED_BLITZ",
            "puzzle_id": "blitz-today",
            "puzzle_title": "60s Speed Blitz",
            "solved": True,
            "score": 160,
            "attempts_used": 1,
            "time_seconds": 60,
        },
        format="json",
    )
    assert post_resp.status_code == 201
    assert post_resp.data["streak"]["current_streak"] == 3
    assert post_resp.data["streak"]["played_today"] is True
    assert post_resp.data["streak"]["streak_at_risk"] is False


@override_settings(LLM_PROVIDER="none", LLM_API_KEY="AQ.fake_test_key", LLM_MODEL="gemini-3.5-flash-lite")
def test_gemini_aq_key_autodetect_and_interactions_reply(monkeypatch):
    from unittest.mock import Mock
    from apps.integrations import llm_provider

    fake_resp = Mock()
    fake_resp.status_code = 200
    fake_resp.json.return_value = {
        "status": "completed",
        "steps": [
            {"type": "thought", "signature": "sig"},
            {"type": "model_output", "content": [{"type": "text", "text": "Mocked Gemini Data Engineer guide."}]},
        ],
    }

    captured = {}

    def _fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return fake_resp

    monkeypatch.setattr(llm_provider.httpx, "post", _fake_post)
    out = llm_provider.generate_career_ai_reply("tell me some about role of data engineer")
    assert out["provider"] == "gemini:gemini-3.5-flash-lite"
    assert out["reply"] == "Mocked Gemini Data Engineer guide."
    assert captured["headers"]["x-goog-api-key"] == "AQ.fake_test_key"
    assert captured["json"]["model"] == "gemini-3.5-flash-lite"


@pytest.mark.django_db
@override_settings(LLM_PROVIDER="none", LLM_API_KEY="")
def test_career_ai_session_lifecycle_and_detailed_studio_tabs():
    Role.objects.get_or_create(code=RoleChoices.CANDIDATE, defaults={"name": "Candidate"})
    user = User.objects.create_user(
        email="studio_tester@nexora.local",
        password="StrongPassword123!",
        full_name="Studio Tester",
    )
    user.role_code = RoleChoices.CANDIDATE
    user.is_verified = True
    user.save()

    client = APIClient()
    client.force_authenticate(user=user)

    # 1. Create, rename, ask in, and delete chat sessions
    s1 = client.post("/api/v1/career-ai/assistant/sessions/", {"title": "DSA Prep"}, format="json")
    assert s1.status_code == 201
    sid = s1.data["id"]
    ren = client.patch(f"/api/v1/career-ai/assistant/{sid}/", {"title": "Data Eng Notes"}, format="json")
    assert ren.status_code == 200
    assert ren.data["title"] == "Data Eng Notes"

    del_resp = client.delete(f"/api/v1/career-ai/assistant/{sid}/")
    assert del_resp.status_code == 204
    assert len(client.get("/api/v1/career-ai/assistant/").data) == 0

    # 2. Skill Gap for Data Engineer + delete
    gap = client.post("/api/v1/career-ai/skill-gap/", {"target_role": "Data Engineer"}, format="json")
    assert gap.status_code == 201
    assert len(gap.data["learning_recommendations"]) > 0
    assert "estimated_hours" in gap.data["learning_recommendations"][0]
    assert client.delete(f"/api/v1/career-ai/skill-gap/{gap.data['id']}/").status_code == 204

    # 3. Career Roadmap has 5 staged milestones
    rm = client.post("/api/v1/career-ai/roadmaps/", {"career_goal": "Data Engineer", "current_level": "FRESHER"}, format="json")
    assert rm.status_code == 201
    assert len(rm.data["milestones"]) == 5
    assert "Stage 1" in rm.data["milestones"][0]["title"]

    # 4. Mock Interview generates 5 Data Engineer questions + rubric score
    mk = client.post("/api/v1/career-ai/mock-interviews/", {"target_role": "Data Engineer", "interview_type": "TECHNICAL"}, format="json")
    assert mk.status_code == 201
    assert len(mk.data["questions"]) == 5
    q1 = mk.data["questions"][0]["id"]
    ans = client.post(
        f"/api/v1/career-ai/mock-interviews/{mk.data['id']}/questions/{q1}/answer/",
        {"answer": "I chose ELT with dbt because warehouse compute scales better, reducing pipeline latency by 35% with automated tests."},
        format="json",
    )
    assert ans.status_code == 200
    assert "Score:" in ans.data["ai_feedback"]

    # 5. Resume Studio full payload + PDF export
    st = client.post(
        "/api/v1/resumes/studio/",
        {
            "title": "Data Eng CV",
            "template_name": "FRESHER_PORTFOLIO",
            "target_role": "Data Engineer",
            "content_json": {
                "full_name": "Studio Tester",
                "email": "studio_tester@nexora.local",
                "summary": "Data engineering candidate building ETL pipelines with Python, SQL, and Airflow.",
                "skills": ["Python", "SQL", "Apache Airflow"],
                "projects": [{"title": "Streaming Pipeline", "description": "Processed 10k events/sec cleanly.", "technologies": ["Kafka", "Python"]}],
            },
        },
        format="json",
    )
    assert st.status_code == 201
    pdf_resp = client.get(f"/api/v1/resumes/studio/{st.data['id']}/export-pdf/")
    assert pdf_resp.status_code == 200
    assert pdf_resp.content[:4] == b"%PDF"
