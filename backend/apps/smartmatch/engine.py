from apps.ai_matching.engine.embeddings import (
    compute_embedding,
    cosine_similarity,
    sanitize_text_for_matching,
)
from apps.ai_matching.engine.taxonomy import extract_skills_from_text, normalize_skill_name
from apps.smartmatch.models import CandidateJobPreference, MatchingModelVersion

DEFAULT_SMARTMATCH_WEIGHTS = {
    "required_skills": 0.35,
    "semantic_similarity": 0.25,
    "experience": 0.15,
    "projects": 0.10,
    "preferred_skills": 0.10,
    "location_workmode": 0.05,
}


def _collect_candidate_signals(candidate):
    """Aggregate normalized skills, project technologies, resume skills, and sanitized text."""
    profile_skills = set(candidate.skills.values_list("canonical_name", flat=True))
    resume_skills = set()
    resume_text = ""
    primary_resume = (
        candidate.resumes.filter(is_deleted=False, is_primary=True).first()
        or candidate.resumes.filter(is_deleted=False).first()
    )
    if primary_resume and hasattr(primary_resume, "parse_result"):
        pr = primary_resume.parse_result
        resume_text = pr.raw_text or ""
        for sk in pr.extracted_skills or []:
            norm = normalize_skill_name(sk)
            if norm:
                resume_skills.add(norm)

    project_skills = set()
    project_texts = []
    for proj in candidate.projects.all():
        project_texts.append(f"{proj.title}: {proj.description}")
        for tech in proj.technologies or []:
            norm = normalize_skill_name(str(tech))
            if norm:
                project_skills.add(norm)
        project_skills.update(extract_skills_from_text(f"{proj.title} {proj.description}"))

    pref = CandidateJobPreference.objects.filter(user=candidate.user).first()
    pref_skills = set()
    if pref and pref.preferred_skills:
        for sk in pref.preferred_skills:
            norm = normalize_skill_name(str(sk))
            if norm:
                pref_skills.add(norm)

    all_skills = profile_skills | resume_skills | project_skills | pref_skills
    if not all_skills and candidate.summary:
        all_skills.update(extract_skills_from_text(candidate.summary))

    exp_texts = [
        f"{e.job_title} at {e.company_name}: {e.description}"
        for e in candidate.experience_entries.all()
    ]
    edu_texts = [
        f"{ed.degree} {ed.field_of_study} from {ed.institution}"
        for ed in candidate.education_entries.all()
    ]
    combined_raw = "\n".join(
        [
            candidate.headline,
            candidate.current_position,
            candidate.summary,
            candidate.career_goal,
            f"Skills: {', '.join(sorted(all_skills))}" if all_skills else "",
            "\n".join(project_texts),
            "\n".join(exp_texts),
            "\n".join(edu_texts),
            resume_text,
        ]
    )
    sanitized = sanitize_text_for_matching(
        combined_raw,
        candidate_name=candidate.full_name,
        candidate_email=candidate.email,
        candidate_phone=candidate.phone,
    )
    return {
        "all_skills": all_skills,
        "resume_skills": resume_skills,
        "project_skills": project_skills,
        "sanitized_text": sanitized,
        "primary_resume": primary_resume,
        "preference": pref,
    }


def _skill_coverage(target_list: list[str], candidate_skills: set[str]) -> tuple[float, list[str], list[str]]:
    if not target_list:
        return 1.0, [], []
    matched = []
    missing = []
    partial_sum = 0.0
    cand_lower = {s.lower(): s for s in candidate_skills}

    for req in target_list:
        norm = normalize_skill_name(req)
        if norm.lower() in cand_lower:
            matched.append(norm)
            partial_sum += 1.0
        else:
            hit = next(
                (v for k, v in cand_lower.items() if norm.lower() in k or k in norm.lower()),
                None,
            )
            if hit:
                matched.append(norm)
                partial_sum += 0.65
            else:
                missing.append(norm)
    return min(1.0, partial_sum / len(target_list)), matched, missing


def _experience_alignment(cand_years: float, min_exp: float, max_exp: float) -> tuple[float, str]:
    if min_exp == 0 and max_exp == 0:
        return 1.0, "Entry-level role matches experience."
    if min_exp <= cand_years <= max_exp:
        return 1.0, f"Candidate experience ({cand_years} yrs) fits the {min_exp}–{max_exp} yr requirement."
    if cand_years > max_exp:
        return 0.9, f"Candidate experience ({cand_years} yrs) exceeds target ceiling ({max_exp} yrs)."
    if min_exp == 0:
        return 1.0, "Candidate meets minimum experience requirement."
    ratio = max(0.0, cand_years / min_exp)
    return round(ratio, 4), f"Candidate has {cand_years} yrs compared to {min_exp} yrs minimum."


def _location_workmode_fit(candidate, job, pref) -> tuple[float, str]:
    score = 0.7  # baseline neutral
    notes = []

    desired_mode = (pref.work_mode if pref and pref.work_mode else candidate.preferred_work_mode) or ""
    if job.work_mode == "REMOTE":
        score = 1.0
        notes.append("Remote role offers full location flexibility.")
    elif desired_mode and desired_mode.upper() == job.work_mode.upper():
        score = 1.0
        notes.append(f"Work mode ({job.work_mode}) matches preference.")
    elif desired_mode:
        score = 0.55

    locs = [loc.lower() for loc in (pref.preferred_locations if pref and pref.preferred_locations else candidate.preferred_locations or [])]
    if candidate.location:
        locs.append(candidate.location.lower())
    job_loc = (job.location or "").lower()
    if job.work_mode != "REMOTE" and locs and job_loc:
        if any(loc in job_loc or job_loc in loc for loc in locs if loc):
            score = max(score, 1.0)
            notes.append(f"Location ({job.location}) matches candidate preference.")
        elif score > 0.6:
            score = 0.6

    return round(score, 4), (" ".join(notes) or f"Work mode: {job.work_mode} ({job.location or 'Flexible'}).")


def compute_smartmatch_pair(candidate, job, weights: dict | None = None) -> dict:
    """
    Compute hybrid, explainable SmartMatch relevance score (0-100) between a candidate and a job.
    Strictly excludes protected attributes and never describes score as hiring probability.
    """
    w = weights or DEFAULT_SMARTMATCH_WEIGHTS
    signals = _collect_candidate_signals(candidate)

    # Job embeddings & skills
    if not job.embedding_vector:
        jd_text = "\n".join(
            [
                job.title,
                job.description,
                job.responsibilities,
                job.education_requirements,
            ]
        )
        job_vec, model_label = compute_embedding(jd_text)
        job.embedding_vector = job_vec
        job.save(update_fields=["embedding_vector", "updated_at"])
    else:
        _, model_label = compute_embedding("warmup")

    if signals["primary_resume"] and signals["primary_resume"].embedding_vector:
        cand_vec = signals["primary_resume"].embedding_vector
    elif candidate.embedding_vector:
        cand_vec = candidate.embedding_vector
    else:
        cand_vec, model_label = compute_embedding(signals["sanitized_text"])
        candidate.embedding_vector = cand_vec
        candidate.save(update_fields=["embedding_vector", "updated_at"])

    sem_0_1 = cosine_similarity(cand_vec, job.embedding_vector)

    req_skills = list(job.skills.filter(is_required=True).values_list("canonical_name", flat=True))
    pref_skills = list(job.skills.filter(is_required=False).values_list("canonical_name", flat=True))
    if not req_skills:
        req_skills = extract_skills_from_text(f"{job.title} {job.description}")

    req_0_1, matched_req, missing_req = _skill_coverage(req_skills, signals["all_skills"])
    pref_0_1, matched_pref, _ = _skill_coverage(pref_skills, signals["all_skills"])
    exp_0_1, exp_note = _experience_alignment(
        float(candidate.total_experience_years or 0),
        float(job.min_experience or 0),
        float(job.max_experience or 10),
    )

    # Project & practical evidence score
    proj_overlap = sorted(set(req_skills).intersection(signals["project_skills"]))
    if req_skills and signals["project_skills"]:
        proj_0_1 = min(1.0, (len(proj_overlap) / max(1, min(len(req_skills), 3))) * 0.8 + 0.2)
    elif candidate.projects.exists():
        proj_0_1 = 0.5
    else:
        proj_0_1 = 0.0

    loc_0_1, loc_note = _location_workmode_fit(candidate, job, signals["preference"])

    overall_0_1 = (
        w["required_skills"] * req_0_1
        + w["semantic_similarity"] * sem_0_1
        + w["experience"] * exp_0_1
        + w["projects"] * proj_0_1
        + w["preferred_skills"] * pref_0_1
        + w["location_workmode"] * loc_0_1
    )
    overall_pct = round(max(0.0, min(100.0, overall_0_1 * 100.0)), 2)

    explanation_points = []
    if matched_req:
        explanation_points.append(
            f"Matched {len(matched_req)}/{len(req_skills)} required skills: {', '.join(matched_req[:6])}."
        )
    if missing_req:
        explanation_points.append(f"Missing required skills: {', '.join(missing_req[:5])}.")
    if proj_overlap:
        explanation_points.append(f"Practical project evidence in: {', '.join(proj_overlap[:4])}.")
    explanation_points.append(exp_note)
    explanation_points.append(loc_note)
    explanation_points.append(f"Semantic job-profile alignment: {round(sem_0_1 * 100)}%.")

    model_ver, _ = MatchingModelVersion.objects.get_or_create(
        name=f"nexora-smartmatch-{model_label}",
        defaults={
            "embedding_model": model_label,
            "version": "smartmatch-v1.0",
            "weights_json": w,
            "is_active": True,
        },
    )

    return {
        "model_version": model_ver,
        "match_score": overall_pct,
        "required_skill_score": round(req_0_1 * 100, 2),
        "semantic_score": round(sem_0_1 * 100, 2),
        "experience_score": round(exp_0_1 * 100, 2),
        "project_score": round(proj_0_1 * 100, 2),
        "preferred_skill_score": round(pref_0_1 * 100, 2),
        "location_workmode_score": round(loc_0_1 * 100, 2),
        "matching_skills": matched_req,
        "missing_skills": missing_req,
        "preferred_skills_found": matched_pref,
        "explanation_points": explanation_points,
        "explanation_summary": " ".join(explanation_points),
        "matched_from_projects": bool(proj_overlap),
        "matched_from_resume": bool(set(matched_req).intersection(signals["resume_skills"])),
    }
