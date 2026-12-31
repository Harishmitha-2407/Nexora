from decimal import Decimal
from apps.common.sqlite_guard import sqlite_write_guard
from apps.ai_matching.engine.embeddings import (
    compute_embedding,
    cosine_similarity,
    sanitize_text_for_matching,
)
from apps.ai_matching.engine.taxonomy import extract_skills_from_text, normalize_skill_name
from apps.ai_matching.models import AIModelVersion, CandidateJobMatch
from apps.companies.models import CompanySettings


def _build_job_text(job) -> str:
    req_skills = list(job.skills.filter(is_required=True).values_list("canonical_name", flat=True))
    pref_skills = list(job.skills.filter(is_required=False).values_list("canonical_name", flat=True))
    parts = [
        job.title,
        job.description,
        job.responsibilities,
        f"Required skills: {', '.join(req_skills)}" if req_skills else "",
        f"Preferred skills: {', '.join(pref_skills)}" if pref_skills else "",
        f"Education: {job.education_requirements}" if job.education_requirements else "",
    ]
    return "\n".join(p for p in parts if p).strip()


def _build_candidate_sanitized_text(candidate, resume=None) -> str:
    skills = list(candidate.skills.values_list("canonical_name", flat=True))
    exp_texts = [
        f"{e.job_title} at {e.company_name}: {e.description}"
        for e in candidate.experience_entries.all()
    ]
    edu_texts = [
        f"{ed.degree} {ed.field_of_study} from {ed.institution}"
        for ed in candidate.education_entries.all()
    ]
    resume_raw = ""
    if resume and hasattr(resume, "parse_result"):
        resume_raw = resume.parse_result.raw_text or ""

    combined = "\n".join(
        [
            candidate.headline,
            candidate.summary,
            f"Skills: {', '.join(skills)}" if skills else "",
            "\n".join(exp_texts),
            "\n".join(edu_texts),
            resume_raw,
        ]
    )
    return sanitize_text_for_matching(
        combined,
        candidate_name=candidate.full_name,
        candidate_email=candidate.email,
        candidate_phone=candidate.phone,
    )


def _compute_skill_coverage(required_list: list[str], candidate_skills: set[str]) -> tuple[float, list[str], list[str]]:
    if not required_list:
        return 1.0, [], []
    matched = []
    missing = []
    partial_sum = 0.0
    cand_lower = {s.lower(): s for s in candidate_skills}

    for req in required_list:
        norm = normalize_skill_name(req)
        if norm.lower() in cand_lower:
            matched.append(norm)
            partial_sum += 1.0
        else:
            # Check substring or semantic near-match via embeddings when candidate has skills
            matched_partial = False
            for c_low in cand_lower:
                if norm.lower() in c_low or c_low in norm.lower():
                    partial_sum += 0.6
                    matched.append(f"{norm} (related)")
                    matched_partial = True
                    break
            if not matched_partial:
                missing.append(norm)
    return min(1.0, partial_sum / len(required_list)), matched, missing


def _compute_experience_score(candidate_years: Decimal, min_exp: Decimal, max_exp: Decimal) -> tuple[float, str]:
    years = float(candidate_years or 0)
    lo = float(min_exp or 0)
    hi = float(max_exp or 10)
    if lo == 0 and hi == 0:
        return 1.0, "No minimum experience required."
    if lo <= years <= hi:
        return 1.0, f"Candidate experience ({years} yrs) is within the {lo}–{hi} yr target range."
    if years > hi:
        # Overqualified shouldn't heavily penalize, minor review note
        return 0.9, f"Candidate experience ({years} yrs) exceeds target ceiling ({hi} yrs)."
    if lo == 0:
        return 1.0, "Meets entry-level requirement."
    ratio = max(0.0, years / lo)
    return round(ratio, 4), f"Candidate has {years} yrs vs {lo} yrs minimum required."


def _compute_education_score(job_edu_req: str, candidate, resume=None) -> tuple[float, list[str]]:
    req = (job_edu_req or "").strip().lower()
    if not req:
        return 1.0, []

    edu_strings = [
        f"{ed.degree} {ed.field_of_study} {ed.institution}".lower()
        for ed in candidate.education_entries.all()
    ]
    if resume and hasattr(resume, "parse_result"):
        for item in resume.parse_result.extracted_education or []:
            edu_strings.append(str(item).lower())

    combined_edu = " ".join(edu_strings)
    if not combined_edu.strip():
        return 0.3, ["No structured education records found; verify education manually."]

    tokens = [t for t in req.replace(",", " ").split() if len(t) > 2]
    if not tokens:
        return 1.0, []
    hits = sum(1 for tok in tokens if tok in combined_edu)
    score = min(1.0, max(0.4, hits / max(1, min(len(tokens), 3))))
    flags = [] if score >= 0.7 else ["Education alignment requires manual recruiter verification."]
    return round(score, 4), flags


def _generate_interview_questions(job, missing_skills: list[str], matched_skills: list[str]) -> list[str]:
    questions = []
    for sk in missing_skills[:2]:
        questions.append(
            f"[AI-Suggested] The role requires {sk}, which wasn't explicit on the resume. Can you share any transferable experience or ramp-up plan for {sk}?"
        )
    for sk in matched_skills[:3]:
        clean_sk = sk.replace(" (related)", "")
        questions.append(
            f"[AI-Suggested] Describe a production challenge you solved using {clean_sk} relevant to {job.title}."
        )
    if not questions:
        questions.append(
            f"[AI-Suggested] Walk us through your most impactful project aligned with {job.title}."
        )
    return questions


def score_candidate_for_job(candidate, job, resume=None) -> CandidateJobMatch:
    """Compute explainable AI match score and persist CandidateJobMatch."""
    with sqlite_write_guard():
        return _score_candidate_for_job_impl(candidate, job, resume=resume)


def _score_candidate_for_job_impl(candidate, job, resume=None) -> CandidateJobMatch:
    if resume is None:
        resume = (
            candidate.resumes.filter(is_deleted=False, is_primary=True).first()
            or candidate.resumes.filter(is_deleted=False).first()
        )

    # Ensure job embedding exists
    if not job.embedding_vector:
        job_vec, model_label = compute_embedding(_build_job_text(job))
        job.embedding_vector = job_vec
        job.save(update_fields=["embedding_vector", "updated_at"])
    else:
        _, model_label = compute_embedding("warmup")

    # Candidate embedding (prefer resume embedding if completed, else sanitized profile embedding)
    if resume and resume.embedding_vector:
        cand_vec = resume.embedding_vector
    elif candidate.embedding_vector:
        cand_vec = candidate.embedding_vector
    else:
        sanitized = _build_candidate_sanitized_text(candidate, resume=resume)
        cand_vec, model_label = compute_embedding(sanitized)
        candidate.embedding_vector = cand_vec
        candidate.save(update_fields=["embedding_vector", "updated_at"])

    sem_sim = cosine_similarity(cand_vec, job.embedding_vector)

    # Skills aggregation (profile + parsed resume)
    cand_skills = set(candidate.skills.values_list("canonical_name", flat=True))
    if resume and hasattr(resume, "parse_result"):
        for sk in resume.parse_result.extracted_skills or []:
            cand_skills.add(normalize_skill_name(sk))
    if not cand_skills and candidate.summary:
        cand_skills.update(extract_skills_from_text(candidate.summary))

    req_skills = list(job.skills.filter(is_required=True).values_list("canonical_name", flat=True))
    pref_skills = list(job.skills.filter(is_required=False).values_list("canonical_name", flat=True))

    req_cov, matched_req, missing_req = _compute_skill_coverage(req_skills, cand_skills)
    pref_cov, matched_pref, _ = _compute_skill_coverage(pref_skills, cand_skills)
    exp_score, exp_note = _compute_experience_score(
        candidate.total_experience_years, job.min_experience, job.max_experience
    )
    edu_score, edu_flags = _compute_education_score(job.education_requirements, candidate, resume=resume)

    # Load company configurable weights
    settings_obj, _ = CompanySettings.objects.get_or_create(company=job.company)
    w_req = float(settings_obj.ai_weight_required_skills)
    w_pref = float(settings_obj.ai_weight_preferred_skills)
    w_sem = float(settings_obj.ai_weight_semantic)
    w_exp = float(settings_obj.ai_weight_experience)
    w_edu = float(settings_obj.ai_weight_education)

    overall_0_1 = (
        w_req * req_cov
        + w_pref * pref_cov
        + w_sem * sem_sim
        + w_exp * exp_score
        + w_edu * edu_score
    )
    overall_pct = round(max(0.0, min(100.0, overall_0_1 * 100.0)), 2)

    review_flags = list(edu_flags)
    if not resume:
        review_flags.append("No resume attached; score relies solely on candidate profile.")
    if missing_req:
        review_flags.append(f"Missing {len(missing_req)} required skill(s): {', '.join(missing_req[:5])}.")
    if exp_score < 0.75:
        review_flags.append(exp_note)

    breakdown = {
        "weights": {
            "required_skills": w_req,
            "preferred_skills": w_pref,
            "semantic_similarity": w_sem,
            "experience": w_exp,
            "education": w_edu,
        },
        "components_pct": {
            "required_skills": round(req_cov * 100, 2),
            "preferred_skills": round(pref_cov * 100, 2),
            "semantic_similarity": round(sem_sim * 100, 2),
            "experience": round(exp_score * 100, 2),
            "education": round(edu_score * 100, 2),
        },
    }

    explanation = (
        f"Overall {overall_pct}% match: Required skills {round(req_cov * 100)}% (weight {w_req}), "
        f"Preferred skills {round(pref_cov * 100)}% (weight {w_pref}), "
        f"Semantic JD similarity {round(sem_sim * 100)}% (weight {w_sem}), "
        f"Experience {round(exp_score * 100)}% (weight {w_exp}), "
        f"Education {round(edu_score * 100)}% (weight {w_edu})."
    )
    ai_summary = (
        f"[AI-Assisted Summary — Human Review Required] Candidate demonstrates {len(matched_req)}/{len(req_skills) or 0} "
        f"required skills for {job.title} with {candidate.total_experience_years} yrs experience. {exp_note}"
    )

    model_ver, _ = AIModelVersion.objects.get_or_create(
        name=f"smartats-{model_label}",
        defaults={
            "embedding_model_name": model_label,
            "scoring_formula_version": "v1.0",
            "is_active": True,
        },
    )

    match_obj, _ = CandidateJobMatch.objects.update_or_create(
        job=job,
        candidate=candidate,
        defaults={
            "resume": resume,
            "model_version": model_ver,
            "overall_score": Decimal(str(overall_pct)),
            "required_skill_score": Decimal(str(round(req_cov * 100, 2))),
            "preferred_skill_score": Decimal(str(round(pref_cov * 100, 2))),
            "semantic_score": Decimal(str(round(sem_sim * 100, 2))),
            "experience_score": Decimal(str(round(exp_score * 100, 2))),
            "education_score": Decimal(str(round(edu_score * 100, 2))),
            "matching_skills": matched_req,
            "missing_required_skills": missing_req,
            "preferred_skills_found": matched_pref,
            "experience_gap_notes": exp_note,
            "areas_requiring_review": review_flags,
            "explanation_summary": explanation,
            "score_breakdown": breakdown,
            "ai_summary": ai_summary,
            "suggested_interview_questions": _generate_interview_questions(job, missing_req, matched_req),
        },
    )
    return match_obj


def semantic_search_candidates(query_text: str, candidates_qs, limit: int = 20) -> list[dict]:
    """Rank authorized candidates accurately against a skill or natural-language query."""
    import re

    clean_query = (query_text or "").strip()
    query_vec, _ = compute_embedding(clean_query)
    query_skills = set(extract_skills_from_text(clean_query))
    query_terms = [
        tok
        for tok in re.findall(r"[a-z0-9_+#.-]+", clean_query.lower())
        if len(tok) >= 2 or tok in {"c", "r"}
    ]

    results = []
    for cand in candidates_qs:
        cand_vec = cand.embedding_vector
        sanitized = _build_candidate_sanitized_text(cand)
        if not cand_vec:
            cand_vec, _ = compute_embedding(sanitized)
            cand.embedding_vector = cand_vec
            cand.save(update_fields=["embedding_vector", "updated_at"])

        sem = max(0.0, cosine_similarity(query_vec, cand_vec))
        cand_skills = set(cand.skills.values_list("canonical_name", flat=True))
        cand_skills_lower = {s.lower() for s in cand_skills}
        searchable_text = f"{cand.headline or ''} {cand.location or ''} {sanitized}".lower()

        overlap = sorted(query_skills.intersection(cand_skills))
        skill_bonus = (len(overlap) / len(query_skills)) if query_skills else 0.0

        term_hits = sum(
            1
            for tok in query_terms
            if tok in cand_skills_lower or tok in searchable_text
        )
        lexical_cov = (term_hits / len(query_terms)) if query_terms else 0.0

        if query_skills:
            # Drop candidates with zero matching requested skills unless strongly related semantically
            if not overlap and sem < 0.35 and lexical_cov == 0.0:
                continue
            combined = round((0.35 * sem + 0.55 * skill_bonus + 0.10 * lexical_cov) * 100, 2)
        else:
            if sem < 0.22 and lexical_cov == 0.0:
                continue
            combined = round((0.65 * sem + 0.35 * lexical_cov) * 100, 2)

        results.append(
            {
                "candidate_id": str(cand.id),
                "full_name": cand.full_name,
                "headline": cand.headline,
                "location": cand.location,
                "total_experience_years": float(cand.total_experience_years),
                "skills": sorted(cand_skills),
                "matched_query_skills": overlap,
                "semantic_score": round(sem * 100, 2),
                "relevance_score": combined,
            }
        )
    results.sort(key=lambda r: r["relevance_score"], reverse=True)
    return results[:limit]
