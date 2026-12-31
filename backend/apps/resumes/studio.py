import re
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas


def analyze_resume_quality(resume, target_job=None, target_role: str = "") -> dict:
    """Compute transparent per-category ATS percentages, missing items, and role keyword analysis."""
    pr = getattr(resume, "parse_result", None)
    if not pr:
        return {
            "completeness_score": 0,
            "skills_count": 0,
            "word_count": 0,
            "ocr_used": False,
            "categories": [],
            "missing_items": ["Parsed resume content unavailable (still processing or parsing failed)."],
            "suggestions": ["Resume is still processing or failed to parse."],
            "job_tailoring_tips": [],
            "role_match": None,
        }

    raw_text = pr.raw_text or ""
    raw_lower = raw_text.lower()
    words = raw_text.split()
    word_count = len(words)
    extracted_skills = pr.extracted_skills or []
    skills_count = len(extracted_skills)
    links = pr.extracted_links or []
    exp_items = pr.extracted_experience or []
    proj_items = pr.extracted_projects or []
    edu_items = pr.extracted_education or []
    has_exp_or_proj = bool(exp_items or proj_items)

    # 1. Contact & Identity
    contact_hits = [bool(pr.extracted_name), bool(pr.extracted_email), bool(pr.extracted_phone)]
    contact_missing = []
    if not pr.extracted_name:
        contact_missing.append("Full Name header")
    if not pr.extracted_email:
        contact_missing.append("Email address")
    if not pr.extracted_phone:
        contact_missing.append("Phone number")
    contact_pct = round((sum(1 for ok in contact_hits if ok) / 3) * 100)

    # 2. Online Profile & Portfolio Links
    links_str = " ".join(str(x).lower() for x in links) + " " + raw_lower
    has_github = "github.com" in links_str
    has_linkedin = "linkedin.com" in links_str
    has_any_link = bool(links) or has_github or has_linkedin
    links_missing = []
    if not has_linkedin:
        links_missing.append("LinkedIn URL")
    if not has_github:
        links_missing.append("GitHub / Portfolio URL")
    links_pct = 100 if (has_linkedin and has_github) else (65 if has_any_link else 0)

    # 3. Skills Coverage
    if skills_count >= 10:
        skills_pct = 100
    elif skills_count >= 5:
        skills_pct = 80
    elif skills_count >= 2:
        skills_pct = 45
    else:
        skills_pct = 0
    skills_missing = [] if skills_count >= 8 else [f"Add {max(1, 8 - skills_count)} more specific technical/role skills (currently {skills_count} parsed)"]

    # 4. Experience, Projects & Quantified Impact
    metric_hits = len(re.findall(r"(\d+%|\$\d+|\d+\+?\s*(?:ms|sec|x|users|requests|pipelines|models|projects))", raw_lower))
    exp_score_parts = [bool(exp_items), bool(proj_items), metric_hits >= 1]
    exp_pct = round((sum(1 for ok in exp_score_parts if ok) / 3) * 100)
    if has_exp_or_proj and exp_pct < 67:
        exp_pct = 67
    exp_missing = []
    if not exp_items:
        exp_missing.append("Work Experience / Internship bullets")
    if not proj_items:
        exp_missing.append("Hands-on Projects section")
    if metric_hits == 0:
        exp_missing.append("Quantified impact metrics (e.g., %, latency reduction, scale)")

    # 5. Education & Certifications
    edu_pct = 100 if edu_items else 0
    edu_missing = [] if edu_items else ["Education degree & institution details"]

    # 6. ATS Formatting, Sections & Readability
    detected_sections = [
        sec
        for sec in ("summary", "experience", "projects", "skills", "education", "certifications")
        if re.search(rf"\b{sec}\b", raw_lower)
    ]
    fmt_checks = [
        word_count >= 150,
        word_count <= 1200,
        len(detected_sections) >= 3,
        not bool(pr.ocr_used),
    ]
    fmt_pct = round((sum(1 for ok in fmt_checks if ok) / len(fmt_checks)) * 100)
    fmt_missing = []
    if word_count < 150:
        fmt_missing.append(f"More descriptive detail (currently {word_count} words; target 200-750)")
    elif word_count > 1200:
        fmt_missing.append(f"Trim verbose copy (currently {word_count} words; keep concise 1-2 pages)")
    if len(detected_sections) < 3:
        fmt_missing.append("Clear standard ATS section headings (Summary, Skills, Experience, Education)")
    if pr.ocr_used:
        fmt_missing.append("Text-selectable PDF export (OCR scan detected; export directly from Docs/Word)")

    categories = [
        {
            "key": "contact",
            "name": "Contact & Header Info",
            "score": contact_pct,
            "weight": 15,
            "status": "STRONG" if contact_pct == 100 else ("PARTIAL" if contact_pct > 0 else "MISSING"),
            "missing": contact_missing,
        },
        {
            "key": "links",
            "name": "Portfolio & Social Links",
            "score": links_pct,
            "weight": 10,
            "status": "STRONG" if links_pct >= 80 else ("PARTIAL" if links_pct > 0 else "MISSING"),
            "missing": links_missing,
        },
        {
            "key": "skills",
            "name": "Technical Skills Depth",
            "score": skills_pct,
            "weight": 25,
            "status": "STRONG" if skills_pct >= 80 else ("PARTIAL" if skills_pct > 0 else "MISSING"),
            "missing": skills_missing,
        },
        {
            "key": "experience",
            "name": "Experience, Projects & Metrics",
            "score": exp_pct,
            "weight": 25,
            "status": "STRONG" if exp_pct >= 80 else ("PARTIAL" if exp_pct > 0 else "MISSING"),
            "missing": exp_missing,
        },
        {
            "key": "education",
            "name": "Education Credentials",
            "score": edu_pct,
            "weight": 10,
            "status": "STRONG" if edu_pct == 100 else "MISSING",
            "missing": edu_missing,
        },
        {
            "key": "formatting",
            "name": "ATS Structure & Readability",
            "score": fmt_pct,
            "weight": 15,
            "status": "STRONG" if fmt_pct >= 75 else ("PARTIAL" if fmt_pct > 0 else "MISSING"),
            "missing": fmt_missing,
        },
    ]

    weighted_score = round(sum(c["score"] * (c["weight"] / 100.0) for c in categories))

    checks = {
        "name_detected": bool(pr.extracted_name),
        "email_detected": bool(pr.extracted_email),
        "phone_detected": bool(pr.extracted_phone),
        "skills_present": skills_count >= 5,
        "education_present": len(edu_items) >= 1,
        "experience_or_projects_present": has_exp_or_proj,
        "links_present": bool(links),
        "adequate_length": word_count >= 120,
    }

    missing_items: list[str] = []
    for c in categories:
        missing_items.extend(c["missing"])

    suggestions = []
    if contact_missing:
        suggestions.append(f"Complete header contact fields: {', '.join(contact_missing)}.")
    if not checks["skills_present"]:
        suggestions.append("List at least 5-8 specific technical/domain skills in a dedicated Skills section.")
    if not checks["experience_or_projects_present"]:
        suggestions.append("Include structured Work Experience or hands-on Projects with measurable impact.")
    if metric_hits == 0:
        suggestions.append("Quantify impact in bullets (numbers, %, latency improvements, users served).")
    if not has_any_link:
        suggestions.append("Add GitHub, LinkedIn, or Portfolio URLs for quick recruiter verification.")
    if not checks["adequate_length"]:
        suggestions.append("Resume text appears brief; elaborate on responsibilities, tools used, and outcomes.")
    if pr.ocr_used:
        suggestions.append("Scanned PDF detected via OCR. Consider exporting as a text-selectable PDF for sharper parsing.")

    tailoring_tips = []
    role_match = None
    if target_job or target_role:
        from apps.career_ai.services import _resolve_role_skills

        if target_job:
            role_label = target_job.title
            req_list = list(target_job.skills.filter(is_required=True).values_list("canonical_name", flat=True))
            if not req_list:
                req_list = _resolve_role_skills(role_label)
        else:
            role_label = target_role.strip()
            req_list = _resolve_role_skills(role_label)

        have_lower = {s.lower(): s for s in extracted_skills}
        matched_kw = [req for req in req_list if req.lower() in have_lower or req.lower() in raw_lower]
        missing_kw = [req for req in req_list if req not in matched_kw]
        kw_pct = round((len(matched_kw) / len(req_list)) * 100) if req_list else 100
        role_match = {
            "target_label": role_label,
            "match_percentage": kw_pct,
            "matched_keywords": matched_kw,
            "missing_keywords": missing_kw,
        }
        categories.append(
            {
                "key": "role_keywords",
                "name": f"Keyword Fit ({role_label})",
                "score": kw_pct,
                "weight": 0,
                "status": "STRONG" if kw_pct >= 75 else ("PARTIAL" if kw_pct >= 40 else "MISSING"),
                "missing": [f"Missing role keywords: {', '.join(missing_kw)}"] if missing_kw else [],
            }
        )
        if missing_kw:
            tailoring_tips.append(
                f"If you have genuine experience with {', '.join(missing_kw)}, highlight those terms explicitly (never fabricate unacquired skills)."
            )
        else:
            tailoring_tips.append(f"All core keywords for {role_label} appear on this resume.")

    return {
        "completeness_score": weighted_score,
        "checks": checks,
        "skills_count": skills_count,
        "word_count": word_count,
        "metric_bullets_detected": metric_hits,
        "detected_sections": detected_sections,
        "ocr_used": bool(pr.ocr_used),
        "extracted_skills": extracted_skills,
        "categories": categories,
        "missing_items": missing_items,
        "suggestions": suggestions,
        "job_tailoring_tips": tailoring_tips,
        "role_match": role_match,
    }


def generate_studio_resume_pdf(doc_obj) -> bytes:
    """Render a properly wrapped, template-styled PDF resume from ResumeStudioDocument."""
    buf = BytesIO()
    p = canvas.Canvas(buf, pagesize=LETTER)
    width, height = LETTER
    left_margin = 48
    max_text_width = width - (left_margin * 2)
    c = doc_obj.content_json or {}
    template = getattr(doc_obj, "template_name", "MODERN_TECH") or "MODERN_TECH"

    accent = {
        "MODERN_TECH": colors.HexColor("#1e3a8a"),
        "MINIMAL_EXECUTIVE": colors.HexColor("#0f172a"),
        "FRESHER_PORTFOLIO": colors.HexColor("#0f766e"),
    }.get(template, colors.HexColor("#1e3a8a"))

    y = height - 48

    def ensure_space(needed: float = 20):
        nonlocal y
        if y - needed < 48:
            p.showPage()
            y = height - 48

    def draw_wrapped(text: str, font="Helvetica", size=9.5, step=13, color=colors.HexColor("#1e293b"), indent=0):
        nonlocal y
        for raw_line in (str(text) or "").splitlines() or [""]:
            wrapped = simpleSplit(raw_line, font, size, max_text_width - indent) or [""]
            for seg in wrapped:
                ensure_space(step)
                p.setFillColor(color)
                p.setFont(font, size)
                p.drawString(left_margin + indent, y, seg)
                y -= step

    def draw_section(heading: str):
        nonlocal y
        ensure_space(28)
        y -= 6
        p.setFillColor(accent)
        p.setFont("Helvetica-Bold", 10.5)
        p.drawString(left_margin, y, heading)
        y -= 4
        p.setStrokeColor(accent)
        p.setLineWidth(0.8)
        p.line(left_margin, y, width - left_margin, y)
        y -= 13

    # Header
    full_name = c.get("full_name") or doc_obj.candidate.full_name
    draw_wrapped(full_name, font="Helvetica-Bold", size=19, step=22, color=accent)
    if doc_obj.target_role:
        draw_wrapped(doc_obj.target_role, font="Helvetica-Bold", size=11, step=15, color=colors.HexColor("#334155"))

    contact_parts = [
        c.get("email") or doc_obj.candidate.email,
        c.get("phone") or doc_obj.candidate.phone,
        c.get("location") or doc_obj.candidate.location,
        c.get("linkedin_url") or "",
        c.get("github_url") or "",
    ]
    contact = "  |  ".join(str(x).strip() for x in contact_parts if str(x).strip())
    if contact:
        draw_wrapped(contact, font="Helvetica", size=9, step=13, color=colors.HexColor("#475569"))
    y -= 4

    if c.get("summary"):
        draw_section("PROFESSIONAL SUMMARY")
        draw_wrapped(c["summary"], font="Helvetica", size=9.5, step=13)

    if c.get("skills"):
        draw_section("TECHNICAL & CORE SKILLS")
        skills_str = ", ".join(c["skills"]) if isinstance(c["skills"], list) else str(c["skills"])
        draw_wrapped(skills_str, font="Helvetica", size=9.5, step=13)

    # Order Projects first for FRESHER_PORTFOLIO
    sections_order = ["projects", "experience"] if template == "FRESHER_PORTFOLIO" else ["experience", "projects"]
    for sec in sections_order:
        if sec == "experience" and c.get("experience"):
            draw_section("EXPERIENCE")
            for item in c["experience"]:
                if isinstance(item, dict):
                    title_line = " — ".join(
                        p_txt for p_txt in [item.get("job_title", ""), item.get("company_name", "")] if p_txt
                    )
                    if item.get("duration"):
                        title_line += f"  ({item['duration']})"
                    if title_line:
                        draw_wrapped(title_line, font="Helvetica-Bold", size=10, step=14)
                    if item.get("description"):
                        draw_wrapped(f"• {item['description']}", font="Helvetica", size=9, step=13, indent=8)
                else:
                    draw_wrapped(f"• {item}", font="Helvetica", size=9, step=13, indent=8)
                y -= 3

        if sec == "projects" and c.get("projects"):
            draw_section("PROJECTS")
            for item in c["projects"]:
                if isinstance(item, dict):
                    title_line = str(item.get("title", "")).strip()
                    techs = item.get("technologies") or []
                    if isinstance(techs, list) and techs:
                        title_line += f"  [{', '.join(str(t) for t in techs)}]"
                    if title_line:
                        draw_wrapped(title_line, font="Helvetica-Bold", size=10, step=14)
                    if item.get("description"):
                        draw_wrapped(f"• {item['description']}", font="Helvetica", size=9, step=13, indent=8)
                    if item.get("github_url"):
                        draw_wrapped(f"Repo: {item['github_url']}", font="Helvetica", size=8.5, step=12, color=accent, indent=8)
                else:
                    draw_wrapped(f"• {item}", font="Helvetica", size=9, step=13, indent=8)
                y -= 3

    if c.get("education"):
        draw_section("EDUCATION")
        for item in c["education"]:
            if isinstance(item, dict):
                deg = " ".join(x for x in [item.get("degree", ""), item.get("field_of_study", "")] if x).strip()
                inst = item.get("institution", "")
                line = " — ".join(x for x in [deg, inst] if x)
                if item.get("year"):
                    line += f" ({item['year']})"
                draw_wrapped(line, font="Helvetica-Bold" if deg else "Helvetica", size=9.5, step=13)
            else:
                draw_wrapped(str(item), font="Helvetica", size=9.5, step=13)

    if c.get("certifications"):
        draw_section("CERTIFICATIONS")
        for cert in c["certifications"]:
            if isinstance(cert, dict):
                line = " — ".join(x for x in [cert.get("name", ""), cert.get("issuing_organization", "")] if x)
                draw_wrapped(f"• {line}", font="Helvetica", size=9.5, step=13)
            else:
                draw_wrapped(f"• {cert}", font="Helvetica", size=9.5, step=13)

    p.save()
    out = buf.getvalue()
    buf.close()
    return out
