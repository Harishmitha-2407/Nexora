from apps.candidates.models import CandidateProfile


def compute_career_readiness(user) -> dict:
    """
    Transparent, explainable Career Readiness Indicator (0-100) derived from
    5 weighted career preparation signals. Presented strictly as guidance.
    """
    profile, _ = CandidateProfile.objects.get_or_create(
        user=user, defaults={"full_name": user.full_name, "email": user.email}
    )
    profile_comp = profile.compute_completeness()  # 0-100

    skill_count = profile.skills.count()
    skills_score = min(100, skill_count * 15)  # 7+ skills -> 100

    proj_count = profile.projects.count()
    projects_score = min(100, proj_count * 40)  # 3+ projects -> 100

    has_completed_resume = profile.resumes.filter(
        is_deleted=False, parsing_status="COMPLETED"
    ).exists()
    has_any_resume = profile.resumes.filter(is_deleted=False).exists()
    resume_score = 100 if has_completed_resume else (60 if has_any_resume else 0)

    mock_count = 0
    try:
        from apps.career_ai.models import MockInterview

        mock_count = MockInterview.objects.filter(user=user, status="COMPLETED").count()
    except Exception:
        mock_count = 0
    interview_prep_score = min(100, mock_count * 50)

    overall = round(
        0.25 * profile_comp
        + 0.25 * skills_score
        + 0.20 * projects_score
        + 0.15 * resume_score
        + 0.15 * interview_prep_score
    )

    suggestions = []
    if profile_comp < 80:
        suggestions.append("Complete your headline, summary, education, and links in Career Passport.")
    if skill_count < 5:
        suggestions.append("Add at least 5 core technical or domain skills to strengthen job matching.")
    if proj_count < 2:
        suggestions.append("Showcase 2+ hands-on projects with GitHub or live demo links.")
    if not has_any_resume:
        suggestions.append("Upload or build a resume in Resume Studio for AI analysis.")
    if mock_count == 0:
        suggestions.append("Complete an AI Mock Interview session to practice role-specific answers.")

    return {
        "overall_score": overall,
        "disclaimer": "Explainable career preparation guidance only — not a measure of personal worth or hiring guarantee.",
        "factors": [
            {"name": "Profile Completeness", "weight": 0.25, "score": profile_comp},
            {"name": "Skills Coverage", "weight": 0.25, "score": skills_score},
            {"name": "Project Evidence", "weight": 0.20, "score": projects_score},
            {"name": "Resume Readiness", "weight": 0.15, "score": resume_score},
            {"name": "Interview Prep Activity", "weight": 0.15, "score": interview_prep_score},
        ],
        "suggestions": suggestions,
    }
