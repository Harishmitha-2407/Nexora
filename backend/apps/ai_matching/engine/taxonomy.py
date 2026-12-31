import re

# Built-in canonical skill taxonomy with aliases. Augmented dynamically by SkillTaxonomy DB table.
DEFAULT_SKILL_TAXONOMY: dict[str, list[str]] = {
    "Python": ["python", "python3", "py"],
    "Django": ["django", "django rest framework", "drf"],
    "FastAPI": ["fastapi"],
    "Flask": ["flask"],
    "JavaScript": ["javascript", "js", "ecmascript", "es6"],
    "TypeScript": ["typescript", "ts"],
    "React.js": ["react", "reactjs", "react.js"],
    "Next.js": ["next", "nextjs", "next.js"],
    "Vue.js": ["vue", "vuejs", "vue.js"],
    "Angular": ["angular", "angularjs"],
    "Node.js": ["node", "nodejs", "node.js"],
    "Express.js": ["express", "expressjs", "express.js"],
    "Java": ["java", "core java", "java 17", "java 11"],
    "Spring Boot": ["spring boot", "springboot", "spring"],
    "C#": ["c#", "csharp", ".net", "dotnet", "asp.net"],
    "C++": ["c++", "cpp"],
    "Go": ["golang", "go"],
    "Rust": ["rust"],
    "PostgreSQL": ["postgresql", "postgres", "psql"],
    "MySQL": ["mysql"],
    "MongoDB": ["mongodb", "mongo"],
    "Redis": ["redis"],
    "SQL": ["sql", "tsql", "pl/sql"],
    "GraphQL": ["graphql"],
    "REST API": ["rest", "restful", "rest api", "restful api"],
    "Docker": ["docker", "dockerfile", "docker compose", "docker-compose"],
    "Kubernetes": ["kubernetes", "k8s"],
    "AWS": ["aws", "amazon web services", "ec2", "s3", "lambda"],
    "Azure": ["azure", "microsoft azure"],
    "GCP": ["gcp", "google cloud", "google cloud platform"],
    "Terraform": ["terraform"],
    "CI/CD": ["ci/cd", "cicd", "github actions", "gitlab ci", "jenkins"],
    "Git": ["git", "github", "gitlab", "bitbucket"],
    "Linux": ["linux", "ubuntu", "bash", "shell scripting"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3", "scss", "sass"],
    "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"],
    "Celery": ["celery"],
    "RabbitMQ": ["rabbitmq"],
    "Kafka": ["kafka", "apache kafka"],
    "Machine Learning": ["machine learning", "ml"],
    "Deep Learning": ["deep learning", "dl"],
    "NLP": ["nlp", "natural language processing"],
    "PyTorch": ["pytorch", "torch"],
    "TensorFlow": ["tensorflow", "tf"],
    "Scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "Sentence Transformers": ["sentence transformers", "sentence-transformers"],
    "Hugging Face": ["huggingface", "hugging face", "transformers"],
    "spaCy": ["spacy"],
    "Data Analysis": ["data analysis", "data analytics"],
    "Power BI": ["power bi", "powerbi"],
    "Tableau": ["tableau"],
    "Pytest": ["pytest"],
    "Playwright": ["playwright"],
    "Jest": ["jest"],
    "Vitest": ["vitest"],
    "Agile": ["agile", "scrum", "kanban"],
    "Project Management": ["project management"],
    "Communication": ["communication", "stakeholder management"],
    "System Design": ["system design", "microservices", "distributed systems"],
}


def _build_alias_map() -> dict[str, str]:
    alias_map: dict[str, str] = {}
    for canonical, aliases in DEFAULT_SKILL_TAXONOMY.items():
        alias_map[canonical.lower()] = canonical
        for alias in aliases:
            alias_map[alias.lower()] = canonical
    return alias_map


_STATIC_ALIAS_MAP = _build_alias_map()


def get_full_alias_map() -> dict[str, str]:
    alias_map = dict(_STATIC_ALIAS_MAP)
    try:
        from apps.ai_matching.models import SkillTaxonomy

        for row in SkillTaxonomy.objects.all():
            alias_map[row.canonical_name.lower()] = row.canonical_name
            for alias in row.aliases or []:
                alias_map[str(alias).strip().lower()] = row.canonical_name
    except Exception:
        # DB may not be migrated yet during startup/migrations
        pass
    return alias_map


def normalize_skill_name(raw_skill: str) -> str:
    cleaned = re.sub(r"\s+", " ", (raw_skill or "").strip())
    if not cleaned:
        return ""
    alias_map = get_full_alias_map()
    key = cleaned.lower()
    if key in alias_map:
        return alias_map[key]
    return cleaned


def extract_skills_from_text(text: str) -> list[str]:
    """Identify canonical skills present in free-form resume or JD text."""
    if not text:
        return []
    alias_map = get_full_alias_map()
    found: dict[str, str] = {}
    lowered = text.lower()
    # Sort longest aliases first to match multi-word skills accurately
    for alias, canonical in sorted(alias_map.items(), key=lambda x: len(x[0]), reverse=True):
        escaped = re.escape(alias)
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
        if re.search(pattern, lowered):
            found[canonical.lower()] = canonical
    return sorted(found.values())
