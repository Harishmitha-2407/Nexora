import time
from django.db import transaction
from apps.audit.services import log_audit_event
from apps.candidates.models import CandidateProfile, CandidateSkill
from apps.common.storage import get_private_file_path, save_private_file
from apps.common.validators import compute_sha256, validate_resume_file
from apps.resumes.models import Resume, ResumeParseResult, ResumeProcessingLog
from apps.resumes.parsers.extractor import extract_text_from_resume
from apps.resumes.parsers.nlp_parser import parse_resume_text


@transaction.atomic
def create_resume_upload(candidate: CandidateProfile, uploaded_file, is_primary: bool = True, actor=None) -> tuple[Resume, bool]:
    """
    Validate and securely store a resume file, detecting duplicate SHA-256 uploads.
    Returns (resume_instance, is_duplicate_file).
    """
    ext = validate_resume_file(uploaded_file)
    sha256 = compute_sha256(uploaded_file)

    existing_same = Resume.objects.filter(candidate=candidate, file_sha256=sha256).first()
    if existing_same:
        return existing_same, True

    latest = Resume.objects.filter(candidate=candidate).order_by("-version_number").first()
    next_version = (latest.version_number + 1) if latest else 1

    if is_primary:
        Resume.objects.filter(candidate=candidate, is_primary=True).update(is_primary=False)

    relative_path = save_private_file(uploaded_file, f"resumes/{candidate.id}", ext)
    resume = Resume.objects.create(
        candidate=candidate,
        version_number=next_version,
        original_filename=uploaded_file.name[:255],
        file_path=relative_path,
        file_extension=ext,
        file_size_bytes=uploaded_file.size,
        file_sha256=sha256,
        is_primary=is_primary,
        parsing_status=Resume.ParsingStatusChoices.PENDING,
    )
    ResumeProcessingLog.objects.create(
        resume=resume,
        stage="UPLOAD",
        status="SUCCESS",
        message=f"Uploaded version {next_version} ({uploaded_file.size} bytes).",
    )
    log_audit_event(
        action="RESUME_UPLOADED",
        module="resumes",
        record_id=resume.id,
        user=actor or candidate.user,
        new_values={"filename": resume.original_filename, "version": next_version},
    )

    from apps.resumes.tasks import parse_resume_task

    transaction.on_commit(lambda: parse_resume_task.delay(str(resume.id)))
    return resume, False


def process_resume_synchronously(resume_id: str) -> Resume:
    """Extract text, parse structured entities, and compute sanitized embedding."""
    resume = Resume.objects.select_related("candidate").get(id=resume_id)
    start = time.monotonic()
    resume.parsing_status = Resume.ParsingStatusChoices.PROCESSING
    resume.parsing_error = ""
    resume.save(update_fields=["parsing_status", "parsing_error", "updated_at"])

    try:
        file_path = get_private_file_path(resume.file_path)
        raw_text, engine, ocr_used = extract_text_from_resume(file_path, resume.file_extension)
        parsed = parse_resume_text(raw_text)

        parse_obj, _ = ResumeParseResult.objects.update_or_create(
            resume=resume,
            defaults={
                "raw_text": parsed["raw_text"],
                "extracted_name": parsed["extracted_name"],
                "extracted_email": parsed["extracted_email"],
                "extracted_phone": parsed["extracted_phone"],
                "extracted_skills": parsed["extracted_skills"],
                "extracted_education": parsed["extracted_education"],
                "extracted_experience": parsed["extracted_experience"],
                "extracted_companies": parsed["extracted_companies"],
                "extracted_job_titles": parsed["extracted_job_titles"],
                "extracted_certifications": parsed["extracted_certifications"],
                "extracted_projects": parsed["extracted_projects"],
                "inferred_experience_years": parsed["inferred_experience_years"],
                "extracted_links": parsed["extracted_links"],
                "parser_engine": engine,
                "ocr_used": ocr_used,
            },
        )

        # Enrich candidate profile non-destructively where fields are empty
        candidate = resume.candidate
        if parsed["extracted_skills"]:
            existing_canonical = set(
                s.lower() for s in candidate.skills.values_list("canonical_name", flat=True)
            )
            for sk in parsed["extracted_skills"]:
                if sk.lower() not in existing_canonical:
                    CandidateSkill.objects.create(candidate=candidate, name=sk, canonical_name=sk)
        if parsed["inferred_experience_years"] is not None and candidate.total_experience_years == 0:
            candidate.total_experience_years = parsed["inferred_experience_years"]
        links = parsed["extracted_links"]
        if links.get("linkedin") and not candidate.linkedin_url:
            candidate.linkedin_url = links["linkedin"][:200]
        if links.get("github") and not candidate.github_url:
            candidate.github_url = links["github"][:200]
        if links.get("portfolio") and not candidate.portfolio_url:
            candidate.portfolio_url = links["portfolio"][:200]
        candidate.embedding_vector = None
        candidate.save()

        # Generate sanitized embedding vector
        from apps.ai_matching.engine.embeddings import compute_embedding, sanitize_text_for_matching

        sanitized = sanitize_text_for_matching(
            raw_text,
            candidate_name=candidate.full_name,
            candidate_email=candidate.email,
            candidate_phone=candidate.phone,
        )
        vec, _model_label = compute_embedding(sanitized)
        resume.embedding_vector = vec
        resume.parsing_status = Resume.ParsingStatusChoices.COMPLETED
        resume.save(update_fields=["embedding_vector", "parsing_status", "updated_at"])

        duration_ms = int((time.monotonic() - start) * 1000)
        ResumeProcessingLog.objects.create(
            resume=resume,
            stage="PARSE_AND_EMBED",
            status="SUCCESS",
            message=f"Extracted {len(parse_obj.extracted_skills)} skills using {engine}.",
            duration_ms=duration_ms,
        )
        from apps.smartmatch.tasks import recompute_candidate_smartmatches_task

        cand_id = str(candidate.id)
        transaction.on_commit(lambda: recompute_candidate_smartmatches_task.delay(cand_id, notify=True))
        return resume
    except Exception as exc:
        duration_ms = int((time.monotonic() - start) * 1000)
        resume.parsing_status = Resume.ParsingStatusChoices.FAILED
        resume.parsing_error = str(exc)[:1000]
        resume.save(update_fields=["parsing_status", "parsing_error", "updated_at"])
        ResumeProcessingLog.objects.create(
            resume=resume,
            stage="PARSE_AND_EMBED",
            status="FAILED",
            message=str(exc)[:1000],
            duration_ms=duration_ms,
        )
        raise
