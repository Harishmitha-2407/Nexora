from io import BytesIO
import docx
import fitz
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from apps.ai_matching.models import CandidateJobMatch
from apps.jobs.models import Job
from apps.resumes.models import Resume


def _make_docx_bytes(text_lines: list[str]) -> bytes:
    doc = docx.Document()
    for ln in text_lines:
        doc.add_paragraph(ln)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _make_pdf_bytes(text_lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 72), "\n".join(text_lines))
    data = doc.tobytes()
    doc.close()
    return data


@pytest.mark.django_db(transaction=True)
def test_resume_upload_parsing_and_explainable_ai_matching():
    client = APIClient()

    # Create company and published job
    client.post(
        "/api/v1/auth/register/company/",
        {
            "email": "recruiter@aiorg.com",
            "password": "StrongPassword!123",
            "full_name": "Recruiter AI",
            "company_name": "AI Org",
        },
        format="json",
    )
    rec_tok = client.post(
        "/api/v1/auth/login/",
        {"email": "recruiter@aiorg.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {rec_tok}")

    job_resp = client.post(
        "/api/v1/jobs/",
        {
            "title": "Senior Python NLP Engineer",
            "description": "Build Django APIs and NLP pipelines with PostgreSQL and Docker.",
            "required_skills": ["Python", "Django", "PostgreSQL", "Docker"],
            "preferred_skills": ["NLP", "Redis"],
            "min_experience": "2.0",
            "max_experience": "6.0",
            "education_requirements": "B.Tech Computer Science",
            "status": "PUBLISHED",
        },
        format="json",
    )
    job_id = job_resp.data["id"]

    # Register candidate & upload DOCX resume
    cand_client = APIClient()
    cand_client.post(
        "/api/v1/auth/register/candidate/",
        {
            "email": "dev@example.com",
            "password": "StrongPassword!123",
            "full_name": "Dev Candidate",
            "consent_data_processing": True,
        },
        format="json",
    )
    cand_tok = cand_client.post(
        "/api/v1/auth/login/",
        {"email": "dev@example.com", "password": "StrongPassword!123"},
        format="json",
    ).data["access"]
    cand_client.credentials(HTTP_AUTHORIZATION=f"Bearer {cand_tok}")

    docx_bytes = _make_docx_bytes(
        [
            "Dev Candidate",
            "dev@example.com | +1-555-234-5678",
            "Summary",
            "4 years of professional experience building Python, Django, Postgres, and Docker services.",
            "Skills",
            "Python, Django, Postgres, Docker, NLP, Git",
            "Education",
            "B.Tech in Computer Science, 2020",
        ]
    )
    uploaded = SimpleUploadedFile(
        "dev_resume.docx",
        docx_bytes,
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    up_resp = cand_client.post("/api/v1/resumes/upload/", {"file": uploaded}, format="multipart")
    assert up_resp.status_code == 201
    resume_id = up_resp.data["resume"]["id"]

    resume_obj = Resume.objects.get(id=resume_id)
    assert resume_obj.parsing_status == Resume.ParsingStatusChoices.COMPLETED
    assert "PostgreSQL" in resume_obj.parse_result.extracted_skills
    assert "Django" in resume_obj.parse_result.extracted_skills

    # Duplicate upload detection
    uploaded_dup = SimpleUploadedFile(
        "dev_resume_copy.docx",
        docx_bytes,
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    dup_resp = cand_client.post("/api/v1/resumes/upload/", {"file": uploaded_dup}, format="multipart")
    assert dup_resp.status_code == 200
    assert dup_resp.data["duplicate_detected"] is True

    # Candidate applies for job -> triggers explainable AI match
    app_resp = cand_client.post(
        "/api/v1/applications/",
        {"job": job_id, "resume": resume_id, "cover_letter": "Excited to contribute!"},
        format="json",
    )
    assert app_resp.status_code == 201

    match = CandidateJobMatch.objects.get(job_id=job_id)
    assert 0 <= float(match.overall_score) <= 100
    assert float(match.required_skill_score) == 100.0
    assert "PostgreSQL" in match.matching_skills
    assert "[AI-Assisted Summary" in match.ai_summary
    assert len(match.suggested_interview_questions) >= 1

    # Recruiter overrides AI score with recorded reason
    ov_resp = client.post(
        f"/api/v1/matching/matches/{match.id}/override/",
        {"overridden_score": "92.50", "override_reason": "Strong architecture portfolio during screening."},
        format="json",
    )
    assert ov_resp.status_code == 200
    assert float(ov_resp.data["effective_score"]) == 92.5

    # Also test PDF resume upload + PyMuPDF parsing + authorized download
    pdf_bytes = _make_pdf_bytes(
        [
            "Dev Candidate",
            "Skills: Python, ReactJS, Docker, Redis",
            "Experience: 5 years of software experience",
        ]
    )
    pdf_file = SimpleUploadedFile("dev_resume.pdf", pdf_bytes, content_type="application/pdf")
    pdf_resp = cand_client.post("/api/v1/resumes/upload/", {"file": pdf_file}, format="multipart")
    assert pdf_resp.status_code == 201
    pdf_resume = Resume.objects.get(id=pdf_resp.data["resume"]["id"])
    assert pdf_resume.parsing_status == Resume.ParsingStatusChoices.COMPLETED
    assert "React.js" in pdf_resume.parse_result.extracted_skills

    dl_resp = cand_client.get(f"/api/v1/resumes/{pdf_resume.id}/download/")
    assert dl_resp.status_code == 200

    # ATS per-category breakdown & missing items inspection
    ats_resp = cand_client.get(f"/api/v1/resumes/{resume_id}/analysis/?target_role=Data%20Engineer")
    assert ats_resp.status_code == 200
    assert 0 <= ats_resp.data["completeness_score"] <= 100
    cat_keys = {c["key"]: c["score"] for c in ats_resp.data["categories"]}
    assert {"contact", "links", "skills", "experience", "education", "formatting", "role_keywords"}.issubset(cat_keys.keys())
    assert len(ats_resp.data["missing_items"]) >= 1
    assert ats_resp.data["role_match"]["target_label"] == "Data Engineer"

    # Semantic search precision: skill queries exclude non-matching candidates
    from apps.accounts.models import User, RoleChoices
    from apps.candidates.models import CandidateProfile, CandidateSkill
    from apps.ai_matching.engine.scorer import semantic_search_candidates

    cpp_user = User.objects.create_user(email="cpp_dev@example.com", password="StrongPassword!123", full_name="Cpp Dev")
    cpp_user.role_code = RoleChoices.CANDIDATE
    cpp_user.is_verified = True
    cpp_user.save()
    cpp_prof = CandidateProfile.objects.create(user=cpp_user, full_name="Cpp Dev", email="cpp_dev@example.com")
    CandidateSkill.objects.create(candidate=cpp_prof, name="C++", canonical_name="C++")

    non_cpp_user = User.objects.create_user(email="py_dev@example.com", password="StrongPassword!123", full_name="Py Dev")
    non_cpp_user.role_code = RoleChoices.CANDIDATE
    non_cpp_user.is_verified = True
    non_cpp_user.save()
    py_prof = CandidateProfile.objects.create(user=non_cpp_user, full_name="Py Dev", email="py_dev@example.com")
    CandidateSkill.objects.create(candidate=py_prof, name="Python", canonical_name="Python")

    sem_hits = semantic_search_candidates(
        "C++",
        CandidateProfile.objects.filter(id__in=[cpp_prof.id, py_prof.id]).prefetch_related("skills"),
    )
    assert len(sem_hits) == 1
    assert sem_hits[0]["full_name"] == "Cpp Dev"
    assert "C++" in sem_hits[0]["matched_query_skills"]
    assert sem_hits[0]["relevance_score"] >= 60.0
