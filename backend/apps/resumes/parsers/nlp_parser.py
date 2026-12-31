import datetime
import re
from decimal import Decimal
from apps.ai_matching.engine.taxonomy import extract_skills_from_text

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}")
URL_RE = re.compile(r"https?://[^\s<>\"')]+|www\.[^\s<>\"')]+", re.IGNORECASE)
YEAR_RANGE_RE = re.compile(
    r"((?:19|20)\d{2})\s*[-–—to]+\s*((?:19|20)\d{2}|present|current|now)",
    re.IGNORECASE,
)
EXP_YEARS_EXPLICIT_RE = re.compile(
    r"(\d+(?:\.\d+)?)\+?\s+years?\s+of\s+(?:professional\s+|work\s+|software\s+)?experience",
    re.IGNORECASE,
)

SECTION_HEADERS = {
    "summary": {"summary", "profile", "objective", "about", "about me", "professional summary"},
    "skills": {"skills", "technical skills", "core competencies", "technologies", "tech stack"},
    "experience": {
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "career history",
    },
    "education": {"education", "academic background", "qualifications"},
    "certifications": {"certifications", "certificates", "licenses & certifications", "licenses"},
    "projects": {"projects", "key projects", "personal projects"},
}

DEGREE_KEYWORDS = ("bachelor", "b.tech", "b.e", "b.sc", "master", "m.tech", "m.sc", "mba", "phd", "diploma")

_SPACY_NLP = None


def _get_nlp():
    global _SPACY_NLP
    if _SPACY_NLP is not None:
        return _SPACY_NLP
    import spacy

    try:
        _SPACY_NLP = spacy.load("en_core_web_sm")
    except Exception:
        _SPACY_NLP = spacy.blank("en")
    return _SPACY_NLP


def _split_sections(lines: list[str]) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {"header": []}
    current = "header"
    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            continue
        cleaned = re.sub(r"[:\-–—|]+$", "", line).strip().lower()
        matched_section = None
        if len(cleaned) <= 45:
            for sec_name, aliases in SECTION_HEADERS.items():
                if cleaned in aliases:
                    matched_section = sec_name
                    break
        if matched_section:
            current = matched_section
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(line)
    return sections


def parse_resume_text(raw_text: str) -> dict:
    """Extract structured candidate attributes from raw resume text."""
    lines = [ln.strip() for ln in (raw_text or "").splitlines() if ln.strip()]
    sections = _split_sections(lines)

    email_match = EMAIL_RE.search(raw_text or "")
    phone_match = PHONE_RE.search(raw_text or "")
    urls = URL_RE.findall(raw_text or "")

    links = {}
    for url in urls:
        norm_url = url if url.lower().startswith("http") else f"https://{url}"
        low = norm_url.lower()
        if "linkedin.com" in low and "linkedin" not in links:
            links["linkedin"] = norm_url
        elif "github.com" in low and "github" not in links:
            links["github"] = norm_url
        elif "portfolio" not in links and "mailto:" not in low:
            links["portfolio"] = norm_url

    # Name heuristic: first PERSON entity via spaCy in top 6 lines, else top non-contact line
    extracted_name = ""
    top_text = "\n".join(lines[:6])
    nlp = _get_nlp()
    if nlp.has_pipe("ner"):
        doc = nlp(top_text)
        for ent in doc.ents:
            if ent.label_ == "PERSON" and len(ent.text.split()) >= 2:
                extracted_name = ent.text.strip()[:150]
                break
    if not extracted_name:
        for ln in lines[:4]:
            if "@" not in ln and not re.search(r"\d{4,}", ln) and 2 <= len(ln.split()) <= 5:
                extracted_name = ln[:150]
                break

    skills = extract_skills_from_text(raw_text or "")

    # Education parsing
    edu_lines = sections.get("education", [])
    education_entries = []
    for ln in edu_lines:
        if any(kw in ln.lower() for kw in DEGREE_KEYWORDS) or len(education_entries) == 0:
            education_entries.append({"summary": ln[:300]})

    # Experience, companies, job titles
    exp_lines = sections.get("experience", [])
    experience_entries = []
    companies = []
    job_titles = []
    year_spans: list[tuple[int, int]] = []
    current_year = datetime.date.today().year

    title_hints = (
        "engineer", "developer", "manager", "lead", "architect", "analyst",
        "scientist", "consultant", "designer", "intern", "director", "recruiter",
    )
    for ln in exp_lines:
        for start_str, end_str in YEAR_RANGE_RE.findall(ln):
            s_yr = int(start_str)
            e_yr = current_year if end_str.lower() in {"present", "current", "now"} else int(end_str)
            if 1970 <= s_yr <= e_yr <= current_year + 1:
                year_spans.append((s_yr, e_yr))

        if any(h in ln.lower() for h in title_hints) and len(ln) <= 140:
            job_titles.append(ln)
            experience_entries.append({"summary": ln[:300]})
            # Check for "Title at Company" or "Title - Company" or "Title | Company"
            parts = re.split(r"\s+(?:at|@|\||-|–)\s+", ln, maxsplit=1)
            if len(parts) == 2 and parts[1].strip():
                companies.append(parts[1].strip()[:120])

    # Explicit or span-inferred total years of experience
    inferred_years = None
    explicit_exp = EXP_YEARS_EXPLICIT_RE.search(raw_text or "")
    if explicit_exp:
        inferred_years = Decimal(explicit_exp.group(1)).quantize(Decimal("0.1"))
    elif year_spans:
        min_start = min(s for s, _ in year_spans)
        max_end = max(e for _, e in year_spans)
        inferred_years = Decimal(str(max(0, max_end - min_start))).quantize(Decimal("0.1"))

    certifications = [{"name": ln[:200]} for ln in sections.get("certifications", [])[:15]]
    projects = [{"title": ln[:200]} for ln in sections.get("projects", [])[:15]]

    return {
        "raw_text": raw_text or "",
        "extracted_name": extracted_name,
        "extracted_email": email_match.group(0) if email_match else "",
        "extracted_phone": phone_match.group(0).strip() if phone_match else "",
        "extracted_skills": skills,
        "extracted_education": education_entries[:10],
        "extracted_experience": experience_entries[:15],
        "extracted_companies": list(dict.fromkeys(companies))[:15],
        "extracted_job_titles": list(dict.fromkeys(job_titles))[:15],
        "extracted_certifications": certifications,
        "extracted_projects": projects,
        "inferred_experience_years": inferred_years,
        "extracted_links": links,
    }
