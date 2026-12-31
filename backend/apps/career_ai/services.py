import json
from apps.ai_matching.engine.taxonomy import normalize_skill_name
from apps.candidates.models import CandidateProfile
from apps.career_ai.models import (
    CareerRoadmap,
    MockInterview,
    MockInterviewQuestion,
    RoadmapMilestone,
    SkillGapAnalysis,
)
from apps.integrations.llm_provider import generate_structured_ai_text

ROLE_BASELINE_SKILLS: dict[str, list[str]] = {
    "backend engineer": ["Python", "Django", "PostgreSQL", "REST API", "Docker", "Redis", "Git", "Unit Testing"],
    "frontend engineer": ["React.js", "TypeScript", "JavaScript", "Tailwind CSS", "HTML", "CSS", "Git", "Accessibility"],
    "full stack engineer": ["Python", "Django", "React.js", "TypeScript", "PostgreSQL", "Docker", "REST API", "Git"],
    "software engineer": ["Python", "SQL", "Git", "Data Structures & Algorithms", "REST API", "Docker", "Testing"],
    "data engineer": ["Python", "SQL", "Apache Spark", "Apache Airflow", "PostgreSQL", "ETL Pipelines", "dbt", "Docker"],
    "data analyst": ["SQL", "Python", "Pandas", "Power BI", "Data Visualization", "Statistics", "PostgreSQL"],
    "data scientist": ["Python", "SQL", "Scikit-learn", "Statistics", "Machine Learning", "Pandas", "A/B Testing", "PyTorch"],
    "ml engineer": ["Python", "Machine Learning", "NLP", "PyTorch", "Scikit-learn", "Pandas", "Docker", "MLOps"],
    "ai engineer": ["Python", "NLP", "Transformers", "RAG", "FastAPI", "Vector Databases", "PyTorch", "Docker"],
    "devops engineer": ["Linux", "Docker", "Kubernetes", "Terraform", "CI/CD", "AWS", "Prometheus", "Git"],
    "cloud engineer": ["AWS", "Terraform", "Docker", "Kubernetes", "Linux", "Networking", "IAM Security", "CI/CD"],
    "cybersecurity engineer": ["Network Security", "OWASP Top 10", "Linux", "IAM", "Python", "Vulnerability Assessment", "Cloud Security"],
    "qa engineer": ["Pytest", "Playwright", "API Testing", "SQL", "CI/CD", "Bug Tracking", "Git"],
    "sdet": ["Python", "Pytest", "Playwright", "REST API", "CI/CD", "Docker", "SQL", "Git"],
    "mobile developer": ["Flutter", "React Native", "TypeScript", "REST API", "State Management", "Git", "Mobile UI"],
    "product manager": ["Product Strategy", "User Research", "SQL", "A/B Testing", "Roadmapping", "Agile", "Analytics"],
    "ui/ux designer": ["Figma", "Design Systems", "Wireframing", "Prototyping", "User Research", "Accessibility"],
}


def _resolve_role_skills(role_label: str) -> list[str]:
    clean = (role_label or "").strip().lower()
    if clean in ROLE_BASELINE_SKILLS:
        return ROLE_BASELINE_SKILLS[clean]
    for key, skills in ROLE_BASELINE_SKILLS.items():
        if key in clean or clean in key:
            return skills
    if "data" in clean and "eng" in clean:
        return ROLE_BASELINE_SKILLS["data engineer"]
    if "ml" in clean or "machine learning" in clean:
        return ROLE_BASELINE_SKILLS["ml engineer"]
    if "ai" in clean:
        return ROLE_BASELINE_SKILLS["ai engineer"]
    if "devop" in clean or "sre" in clean:
        return ROLE_BASELINE_SKILLS["devops engineer"]
    if "front" in clean:
        return ROLE_BASELINE_SKILLS["frontend engineer"]
    if "back" in clean:
        return ROLE_BASELINE_SKILLS["backend engineer"]
    if "qa" in clean or "test" in clean:
        return ROLE_BASELINE_SKILLS["sdet"]
    return ["Python", "JavaScript", "SQL", "Git", "REST API", "Docker"]


def run_skill_gap_analysis(user, target_role: str = "", target_job=None) -> SkillGapAnalysis:
    profile, _ = CandidateProfile.objects.get_or_create(
        user=user, defaults={"full_name": user.full_name, "email": user.email}
    )
    user_skills = set(profile.skills.values_list("canonical_name", flat=True))
    user_skills_lower = {s.lower(): s for s in user_skills}

    if target_job:
        role_label = target_job.title
        required = list(target_job.skills.values_list("canonical_name", flat=True))
        if not required:
            required = _resolve_role_skills(role_label)
    else:
        role_label = (target_role or profile.career_goal or "Full Stack Engineer").strip()
        required = _resolve_role_skills(role_label)

    existing = []
    missing = []
    related = []
    for req in required:
        norm = normalize_skill_name(req)
        if norm.lower() in user_skills_lower:
            existing.append(norm)
        else:
            hit_rel = next(
                (v for k, v in user_skills_lower.items() if norm.lower() in k or k in norm.lower()),
                None,
            )
            if hit_rel:
                related.append(f"{norm} (related: {hit_rel})")
            else:
                missing.append(norm)

    cov = round((len(existing) / len(required)) * 100) if required else 100
    recs = [
        {
            "skill": sk,
            "priority": "HIGH" if idx < 3 else "MEDIUM",
            "estimated_hours": "8-12 hrs" if idx < 3 else "5-8 hrs",
            "topic": f"Core architecture, best practices, and edge-case handling for {sk} in {role_label}",
            "practice_milestone": f"Implement a tested mini-module using {sk} and document setup + trade-offs in GitHub.",
        }
        for idx, sk in enumerate(missing)
    ]

    return SkillGapAnalysis.objects.create(
        user=user,
        target_job=target_job,
        target_role=role_label,
        existing_skills=existing,
        missing_skills=missing,
        related_skills=related,
        learning_recommendations=recs,
        coverage_percentage=cov,
    )


def create_career_roadmap(user, career_goal: str, current_level: str = "FRESHER") -> CareerRoadmap:
    gap = run_skill_gap_analysis(user, target_role=career_goal)
    roadmap = CareerRoadmap.objects.create(
        user=user,
        career_goal=career_goal,
        current_level=current_level,
        target_skills=gap.missing_skills or gap.existing_skills,
    )
    focus_skills = list(gap.missing_skills)
    fallback_skills = ["System Design & Scalability", "Automated Testing & CI/CD", "Cloud Deployment & Observability"]
    for extra in fallback_skills:
        if len(focus_skills) >= 5:
            break
        if extra not in focus_skills:
            focus_skills.append(extra)

    level_depth = {
        "FRESHER": ("Week 1-2 Foundations", "Build core fluency and write clean tested code"),
        "JUNIOR": ("Production Depth", "Apply patterns with real datasets, indexing, and error handling"),
        "MID": ("Architecture & Scale", "Design fault-tolerant systems, benchmarks, and trade-off docs"),
        "SENIOR": ("System Leadership", "Drive end-to-end architecture, SLAs, and cross-team mentoring"),
    }.get(current_level.upper(), ("Focused Sprint", "Practice core concepts and verify with tests"))

    stage_labels = [
        "Stage 1 · Core Competency",
        "Stage 2 · Applied Engineering",
        "Stage 3 · Integration & Data Flow",
        "Stage 4 · Reliability & Testing",
        "Stage 5 · Capstone Portfolio Proof",
    ]

    for idx, sk in enumerate(focus_skills[:5], start=1):
        stage = stage_labels[idx - 1]
        RoadmapMilestone.objects.create(
            roadmap=roadmap,
            order=idx,
            title=f"{stage}: Master {sk} for {career_goal}",
            description=(
                f"[{level_depth[0]}] {level_depth[1]} centered on {sk}. "
                f"Cover core primitives, common pitfalls, performance tuning, and interview explanations."
            ),
            suggested_project=(
                f"Build & push a documented GitHub module demonstrating {sk} tailored to {career_goal} "
                f"with unit/integration tests and benchmark notes."
            ),
        )
    return roadmap


def _role_technical_questions(target_role: str) -> list[str]:
    clean = (target_role or "").lower()
    if "data" in clean and "eng" in clean:
        return [
            "Explain the difference between ETL and ELT, and when you choose Spark vs SQL-based warehouse transformations (dbt).",
            f"Design a fault-tolerant batch + streaming ingestion pipeline for {target_role} handling late-arriving events and duplicate records.",
            "How do partitioning, clustering/bucketing, and columnar formats (Parquet) improve analytical query performance?",
            "How do you implement automated data quality validation and backfill recovery without corrupting downstream tables?",
            "Describe a challenging pipeline bottleneck or schema evolution issue you solved and how you measured the improvement.",
        ]
    if "front" in clean or "react" in clean or "ui" in clean:
        return [
            "Explain how React reconciliation, `useEffect` cleanup, `useMemo`, and `useCallback` affect real-world rendering performance.",
            f"How do you architect state management, API caching, and optimistic UI updates for a production {target_role} app?",
            "How do you diagnose and improve Core Web Vitals (LCP, CLS, INP) and bundle size in a Vite/React application?",
            "Walk through accessibility (WCAG), keyboard navigation, and responsive layout testing across desktop and mobile.",
            "Describe a complex UI bug or async race condition you resolved and how you verified it stayed fixed.",
        ]
    if "ml" in clean or "ai" in clean or "data scien" in clean:
        return [
            "Explain the bias-variance trade-off, overfitting mitigation (L1/L2, Dropout, CV), and choosing precision/recall/F1 vs ROC-AUC.",
            f"Design an end-to-end semantic search or RAG system for {target_role}, covering chunking, embeddings, ranking, and latency.",
            "How do you detect and monitor data drift, hallucination risk, and fairness/bias in production ML models?",
            "Walk through feature engineering, baseline modeling, and error analysis on an imbalanced dataset.",
            "Describe an ML/NLP project you built from raw data to evaluation—what failed first and how did you iterate?",
        ]
    if "devop" in clean or "cloud" in clean or "sre" in clean:
        return [
            "Compare Docker containers vs VMs and explain how Kubernetes Deployments, Services, and readiness probes prevent downtime.",
            f"Design a zero-downtime CI/CD and Terraform Infrastructure-as-Code workflow for a {target_role} environment.",
            "How do you diagnose elevated p99 latency, memory leaks, or CrashLoopBackOff incidents in production?",
            "Explain least-privilege IAM, secrets management, TLS termination, and container security scanning.",
            "Describe an outage or deployment failure scenario and the runbook/automation changes you would introduce.",
        ]
    return [
        f"Design a scalable REST API and PostgreSQL schema (with indexing and tenant isolation) for a core feature in {target_role}.",
        "How do you diagnose and fix N+1 database queries, slow endpoints, and concurrency/locking bottlenecks?",
        "Explain JWT access/refresh token rotation, password hashing, and enforcing RBAC on backend endpoints (not just the UI).",
        "How do you offload heavy work asynchronously (Celery/Redis) with idempotency, retries, and failure logging?",
        "Walk through a real engineering project you built: architecture choices, trade-offs, testing strategy, and measurable results.",
    ]


def create_mock_interview(user, target_role: str, interview_type: str) -> MockInterview:
    iv = MockInterview.objects.create(
        user=user, target_role=target_role, interview_type=interview_type
    )

    ai_raw = generate_structured_ai_text(
        f"Generate exactly 5 realistic, distinct {interview_type} interview questions for a {target_role} candidate. "
        "Return ONLY a JSON array of 5 concise question strings, no markdown fencing.",
        context_summary=f"Role={target_role}, Type={interview_type}",
    )
    questions: list[str] = []
    if ai_raw:
        try:
            cleaned = ai_raw.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.strip("`").lstrip("json").strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed, list):
                questions = [str(q).strip() for q in parsed if str(q).strip()][:5]
        except Exception:
            questions = []

    if not questions:
        if interview_type == MockInterview.TypeChoices.HR:
            questions = [
                f"Walk me through your background and why you are targeting {target_role}.",
                "Tell me about a time you navigated an ambiguous deadline or conflicting feedback.",
                "What kind of engineering and team collaboration culture brings out your best work?",
                "What motivates you when learning unfamiliar tools or stepping outside your comfort zone?",
                f"Where do you want to grow technically over your first 6-12 months as a {target_role}?",
            ]
        elif interview_type == MockInterview.TypeChoices.BEHAVIORAL:
            questions = [
                "Describe a challenging technical disagreement with a teammate and how you reached alignment.",
                "Tell me about a mistake or production issue you owned—what root cause and safeguards followed?",
                "Give an example of learning an unfamiliar technology quickly to deliver a project on schedule.",
                "Describe a time you improved a slow, manual, or error-prone process on your own initiative.",
                "Tell me about handling competing priorities when everything felt urgent—how did you triage?",
            ]
        else:
            questions = _role_technical_questions(target_role)

    for idx, q_text in enumerate(questions, start=1):
        MockInterviewQuestion.objects.create(
            mock_interview=iv, order=idx, question_text=q_text
        )
    return iv


def evaluate_mock_answer(question_obj: MockInterviewQuestion, answer_text: str) -> MockInterviewQuestion:
    iv = question_obj.mock_interview
    ai_raw = generate_structured_ai_text(
        f"Evaluate this candidate answer to a {iv.interview_type} interview question for {iv.target_role}.\n"
        f"Question: {question_obj.question_text}\n"
        f"Candidate Answer: {answer_text}\n\n"
        'Return ONLY JSON with keys: "score" (integer 0-100), "strengths" (concise string), '
        '"improvements" (actionable suggestions + stronger framing tip).',
        context_summary=f"Role={iv.target_role}",
    )
    if ai_raw:
        try:
            cleaned = ai_raw.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.strip("`").lstrip("json").strip()
            parsed = json.loads(cleaned)
            score = max(0, min(100, int(parsed.get("score", 70))))
            strengths = str(parsed.get("strengths") or "Clear response recorded.").strip()
            improvements = str(parsed.get("improvements") or "Add concrete metrics and trade-offs.").strip()
            question_obj.user_answer = answer_text
            question_obj.ai_feedback = f"[Score: {score}/100 · AI Practice Guidance] {strengths}"
            question_obj.suggested_improvements = improvements
            question_obj.save()
            return question_obj
        except Exception:
            pass

    words = len((answer_text or "").split())
    lower = (answer_text or "").lower()
    score = 45
    signals = []
    tips = []
    if words >= 45:
        score += 20
        signals.append("Strong depth and articulation.")
    elif words >= 25:
        score += 12
        signals.append("Good baseline explanation.")
    else:
        tips.append("Expand your answer (aim for 60-150 words) using Situation/Design -> Action -> Measurable Result.")

    if any(k in lower for k in ("metric", "%", "latency", "test", "scale", "security", "result", "impact", "throughput", "index")):
        score += 18
        signals.append("Includes measurable impact or engineering rigor.")
    else:
        tips.append("Add concrete metrics (e.g., latency %, query speedup, test coverage) or edge-case checks.")

    if any(k in lower for k in ("because", "trade-off", "tradeoff", "alternative", "chose", "decided", "versus", "vs")):
        score += 15
        signals.append("Demonstrates explicit architectural/decision reasoning.")
    else:
        tips.append("Explain *why* you chose your approach over alternatives and mention one trade-off.")

    score = min(98, score)
    question_obj.user_answer = answer_text
    question_obj.ai_feedback = (
        f"[Score: {score}/100 · Practice Guidance — Not a hiring prediction] "
        + (" ".join(signals) or "Answer recorded.")
    )
    question_obj.suggested_improvements = " ".join(tips) or "Well-structured, evidence-backed response."
    question_obj.save()
    return question_obj
