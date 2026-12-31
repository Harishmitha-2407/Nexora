import logging
import os
import re
import sys
from pathlib import Path
import httpx
from django.conf import settings
from apps.ai_matching.engine.embeddings import compute_embedding, cosine_similarity
from apps.ai_matching.engine.taxonomy import extract_skills_from_text

logger = logging.getLogger("apps.career_ai")


class _KnowledgeTopic:
    def __init__(
        self,
        title: str,
        keywords: tuple[str, ...],
        phrases: tuple[str, ...] = (),
        answer: str = "",
        category: str = "TECH",
    ):
        self.title = title
        self.keywords = keywords
        self.phrases = phrases
        self.answer = answer
        self.category = category


_KNOWLEDGE_BASE: list[_KnowledgeTopic] = [
    _KnowledgeTopic(
        title="Data Engineer Role, Skills, Tools & Career Path",
        phrases=(
            "data engineer",
            "role of data engineer",
            "data engineering",
            "etl pipeline",
            "data warehouse",
            "data lakehouse",
            "apache spark",
            "apache airflow",
        ),
        keywords=("etl", "elt", "pipeline", "pipelines", "spark", "airflow", "dbt", "snowflake", "bigquery", "kafka", "warehouse", "lakehouse"),
        category="CAREER",
        answer=(
            "**Data Engineer Role & Responsibilities:**\n"
            "• **Core Purpose:** Design, build, and maintain reliable, scalable data pipelines that collect raw data from apps/APIs/logs, clean & transform it, and deliver analysis-ready datasets to analysts, data scientists, and ML systems.\n"
            "• **Day-to-Day Responsibilities:**\n"
            "  1. Build batch & streaming **ETL/ELT pipelines** with strong schema validation and data quality checks.\n"
            "  2. Design dimensional schemas (Star/Snowflake), partition/cluster large tables, and optimize SQL queries.\n"
            "  3. Orchestrate workflows, monitor SLA/latency failures, and manage cloud storage & data governance.\n"
            "• **Must-Have Tech Stack:**\n"
            "  - **Languages & Querying:** Python, Advanced SQL (window functions, CTEs, query plans).\n"
            "  - **Processing & Streaming:** Apache Spark (PySpark), Apache Kafka, Pandas/Polars.\n"
            "  - **Orchestration & Transformation:** Apache Airflow / Prefect, dbt.\n"
            "  - **Warehouses & Cloud:** PostgreSQL, Snowflake / BigQuery / Redshift, AWS S3 / Azure Data Lake, Docker.\n"
            "• **Starter Portfolio Project:** Build an automated pipeline ingesting public API/CSV data -> validating with PyTest/Great Expectations -> loading into PostgreSQL/Snowflake -> transforming via dbt + Airflow DAGs."
        ),
    ),
    _KnowledgeTopic(
        title="Data Scientist & Data Analyst Roles",
        phrases=("data scientist", "data analyst", "data analytics", "role of data scientist", "role of data analyst", "a/b testing"),
        keywords=("analyst", "analytics", "scientist", "tableau", "powerbi", "statistics", "hypothesis", "regression", "classification", "eda"),
        category="CAREER",
        answer=(
            "**Data Analyst vs Data Scientist Roles:**\n"
            "• **Data Analyst:** Turns historical & live operational data into business insights, KPIs, and executive dashboards using **SQL, Excel, Python (Pandas), Power BI / Tableau**, and funnel/cohort analysis.\n"
            "• **Data Scientist:** Builds predictive & prescriptive statistical/ML models, designs **A/B tests & experiments**, performs feature engineering, and communicates uncertainty/impact using **Python, Scikit-learn, Statsmodels, PyTorch/XGBoost**, and SQL.\n"
            "• **Portfolio Tip:** Show end-to-end business impact (problem -> data cleaning -> EDA -> baseline vs tuned model/dashboard -> measurable recommendation)."
        ),
    ),
    _KnowledgeTopic(
        title="AI & Machine Learning Engineer Role",
        phrases=("ai engineer", "ml engineer", "machine learning engineer", "role of ai engineer", "mlops"),
        keywords=("mlops", "inference", "deployment", "pytorch", "tensorflow", "langchain", "rag", "agents"),
        category="CAREER",
        answer=(
            "**AI / Machine Learning Engineer Role:**\n"
            "• **Core Focus:** Productionizes ML/DL/LLM systems — bridging research notebooks to reliable, low-latency APIs and automated training pipelines.\n"
            "• **Key Responsibilities:** Model fine-tuning & evaluation, embedding/vector search & **RAG pipelines**, model serving (FastAPI/Django + ONNX/vLLM), drift monitoring, and latency/cost optimization.\n"
            "• **Core Stack:** Python, PyTorch, Hugging Face Transformers / Sentence-Transformers, Scikit-learn, Vector DBs (pgvector/FAISS), Docker, FastAPI/Django, CI/CD for ML."
        ),
    ),
    _KnowledgeTopic(
        title="Software Engineer, Full Stack, Backend & Frontend Roles",
        phrases=(
            "software engineer",
            "full stack",
            "fullstack",
            "backend developer",
            "backend engineer",
            "frontend developer",
            "frontend engineer",
            "web developer",
        ),
        keywords=("sde", "fullstack", "backend", "frontend", "django", "fastapi", "nodejs", "nextjs"),
        category="CAREER",
        answer=(
            "**Software Engineering (Backend / Frontend / Full Stack) Roles:**\n"
            "• **Backend Engineer:** Designs REST/GraphQL APIs, PostgreSQL schemas, auth/RBAC, caching (Redis), async workers (Celery), and fault-tolerant microservices.\n"
            "• **Frontend Engineer:** Builds accessible, responsive UIs with React/TypeScript, state/cache management (TanStack Query/Redux), performance optimization (Core Web Vitals), and E2E testing.\n"
            "• **Full Stack Engineer:** Connects UI + API + Database end-to-end, owning deployment (Docker/Nginx/CI) and observability."
        ),
    ),
    _KnowledgeTopic(
        title="DevOps, Cloud & Site Reliability Engineering (SRE) Roles",
        phrases=("devops engineer", "cloud engineer", "sre", "site reliability", "role of devops"),
        keywords=("devops", "sre", "terraform", "ansible", "aws", "azure", "gcp", "prometheus", "grafana", "linux"),
        category="CAREER",
        answer=(
            "**DevOps / Cloud / SRE Engineer Role:**\n"
            "• **Core Focus:** Automates build-test-deploy pipelines, infrastructure provisioning, reliability, and cloud cost/security posture.\n"
            "• **Core Stack:** Linux & Bash, GitHub Actions / GitLab CI, Docker & Kubernetes, **Terraform** (IaC), AWS/GCP/Azure, Nginx/reverse proxies, and monitoring (Prometheus, Grafana, OpenTelemetry)."
        ),
    ),
    _KnowledgeTopic(
        title="Cybersecurity, QA/SDET, Mobile, UI/UX & Product Roles",
        phrases=("cybersecurity", "security engineer", "qa engineer", "sdet", "product manager", "ui/ux", "mobile developer", "flutter developer"),
        keywords=("cybersecurity", "pentest", "owasp", "sdet", "playwright", "selenium", "flutter", "android", "figma", "pm"),
        category="CAREER",
        answer=(
            "**Specialized Tech Career Roles:**\n"
            "• **QA / SDET:** Builds automated unit, API, and E2E test suites (Pytest, Playwright, Cypress) and CI quality gates.\n"
            "• **Cybersecurity / AppSec:** Secures APIs, IAM/RBAC, cloud posture, threat modeling, and OWASP Top 10 defenses.\n"
            "• **Mobile Engineer:** Cross-platform or native apps with React Native, Flutter, Kotlin (Android), or Swift (iOS).\n"
            "• **UI/UX & Product Manager:** User research, Figma design systems & accessibility (UI/UX); roadmap prioritization, PRDs, and metrics (PM)."
        ),
    ),
    _KnowledgeTopic(
        title="SQL JOIN Types",
        phrases=("sql join", "inner join", "left join", "right join", "full join", "outer join", "self join", "cross join"),
        keywords=("join", "joins", "sql"),
        answer=(
            "**SQL JOIN Types Explained Clearly:**\n"
            "• **INNER JOIN:** Returns only rows where the join key matches in *both* tables.\n"
            "• **LEFT (OUTER) JOIN:** Keeps *all* rows from the left table and matching rows from the right table (`NULL` when no match).\n"
            "• **RIGHT (OUTER) JOIN:** Keeps *all* rows from the right table and matching rows from the left table.\n"
            "• **FULL OUTER JOIN:** Keeps all rows from both tables, filling `NULL` on whichever side has no match.\n"
            "• **CROSS JOIN:** Cartesian product of every row in Table A paired with every row in Table B.\n"
            "• **SELF JOIN:** Joins a table to itself (e.g., employee -> manager hierarchy).\n"
            "• **Tip:** Use `WHERE` to filter individual rows before grouping, and `HAVING` to filter grouped aggregates."
        ),
    ),
    _KnowledgeTopic(
        title="DBMS ACID Properties, Transactions & Indexing",
        phrases=("acid", "database transaction", "b-tree index", "database indexing", "normalization", "1nf", "2nf", "3nf", "explain analyze", "n+1"),
        keywords=("acid", "atomicity", "durability", "isolation", "normalization", "indexing", "dbms", "postgres", "postgresql", "mysql"),
        answer=(
            "**ACID Properties & Core DBMS Concepts:**\n"
            "• **Atomicity:** All operations in a transaction succeed together or roll back cleanly as one unit.\n"
            "• **Consistency:** Transactions move the database strictly between valid states honoring constraints & foreign keys.\n"
            "• **Isolation:** Concurrent transactions don't corrupt each other (Read Committed, Repeatable Read, Serializable).\n"
            "• **Durability:** Once committed, changes survive crashes via write-ahead logging (WAL).\n"
            "• **Performance Best Practices:** Add B-Tree indexes on foreign keys & filter columns, inspect query plans with `EXPLAIN ANALYZE`, and use Django `select_related` / `prefetch_related` to prevent N+1 queries."
        ),
    ),
    _KnowledgeTopic(
        title="SQL vs NoSQL Databases",
        phrases=("sql vs nosql", "relational vs non-relational", "postgres vs mongo", "mysql vs mongodb"),
        keywords=("nosql", "mongodb", "relational", "schema"),
        answer=(
            "**SQL (Relational) vs NoSQL Comparison:**\n"
            "• **SQL (PostgreSQL, MySQL):** Fixed/relational schema with tables, foreign keys, strong ACID transactions, complex JOINs. Best for financial records, ATS workflows, ERP, and relational integrity.\n"
            "• **NoSQL (MongoDB, Redis, Cassandra, DynamoDB):** Document, key-value, wide-column, or graph stores with flexible schemas and horizontal sharding. Best for caching (Redis), high-throughput event logs, or unstructured JSON payloads.\n"
            "• **Rule of Thumb:** Default to PostgreSQL for core transactional business data and add Redis for caching/queues."
        ),
    ),
    _KnowledgeTopic(
        title="Python List vs Tuple, Generators, Decorators & Async",
        phrases=(
            "list vs tuple",
            "difference between list and tuple",
            "python generator",
            "yield keyword",
            "python decorator",
            "python gil",
            "global interpreter lock",
            "asyncio",
        ),
        keywords=("python", "tuple", "generator", "yield", "decorator", "decorators", "gil", "list"),
        answer=(
            "**Core Python Concepts:**\n"
            "• **List vs Tuple:** A `list` (`[1, 2]`) is mutable, slightly heavier in memory, and supports `.append()`/`.sort()`. A `tuple` (`(1, 2)`) is immutable, faster to iterate, memory-compact, and hashable (so tuples can serve as `dict` keys or `set` members).\n"
            "• **Generators & `yield`:** Functions using `yield` produce values lazily one at a time in O(1) memory instead of allocating an entire list at once.\n"
            "• **Decorators:** Higher-order functions (`@wrapper`) that wrap another function to add cross-cutting behavior like auth checks, timing, or caching.\n"
            "• **Concurrency:** CPython's GIL allows one thread to execute Python bytecode at a time — use `asyncio` for I/O-bound concurrency and `multiprocessing` / Celery workers for CPU-bound parallelism."
        ),
    ),
    _KnowledgeTopic(
        title="Overfitting, Underfitting, Bias-Variance & ML Metrics",
        phrases=(
            "overfitting",
            "underfitting",
            "bias variance",
            "bias-variance",
            "l1 vs l2",
            "ridge vs lasso",
            "precision and recall",
            "f1 score",
            "roc auc",
            "cross validation",
            "gradient descent",
        ),
        keywords=("overfitting", "underfitting", "regularization", "lasso", "ridge", "dropout", "precision", "recall", "auc", "variance"),
        answer=(
            "**Core Machine Learning Concepts Explained:**\n"
            "• **Overfitting (High Variance):** Model memorizes training noise and performs poorly on unseen test data. Fix with more data, **L1 (Lasso) / L2 (Ridge) regularization**, Dropout, early stopping, simpler models, or k-fold cross-validation.\n"
            "• **Underfitting (High Bias):** Model is too simple to capture underlying patterns (poor train AND test accuracy). Fix by adding better features or increasing model capacity.\n"
            "• **Evaluation Metrics:** Precision = `TP / (TP + FP)` (accuracy of positive predictions); Recall = `TP / (TP + FN)` (fraction of actual positives caught); **F1 Score** = harmonic mean `2·P·R / (P + R)` (ideal for imbalanced classes)."
        ),
    ),
    _KnowledgeTopic(
        title="Natural Language Processing (NLP) & Transformers",
        phrases=("natural language processing", "self attention", "self-attention", "tf-idf", "sentence transformer", "rag", "retrieval augmented"),
        keywords=("nlp", "natural", "transformer", "transformers", "bert", "llm", "embedding", "embeddings", "tokenization", "tfidf", "word2vec", "attention"),
        answer=(
            "Core Concepts in Natural Language Processing (NLP):\n\n"
            "1. Text Representation & Classical NLP:\n"
            "   - Preprocessing: Tokenization (word/subword BPE), Normalization, Lemmatization, Stopwords.\n"
            "   - Linguistic Analysis: Part-of-Speech (POS) tagging, Named Entity Recognition (NER), Dependency Parsing.\n"
            "   - Vectorization: Bag-of-Words (BoW), TF-IDF (Term Frequency-Inverse Document Frequency), n-grams, and Cosine Similarity.\n\n"
            "2. Dense Word Embeddings & Sequence Models:\n"
            "   - Static Embeddings: Word2Vec (CBOW/Skip-gram), GloVe, FastText.\n"
            "   - Sequence Architectures: RNNs, LSTMs/GRUs, Seq2Seq encoder-decoder models, and Bahdanau Attention.\n\n"
            "3. Transformers & Modern Applied NLP:\n"
            "   - Self-Attention (`softmax(Q·Kᵀ / √d_k)·V`), Multi-Head Attention, Positional Encoding.\n"
            "   - Pretrained Encoders & Sentence Embeddings: BERT, RoBERTa, Sentence-Transformers (`all-MiniLM-L6-v2` bi-encoders for semantic search & ATS matching).\n"
            "   - Generative LLMs & Applied Systems: Retrieval-Augmented Generation (RAG), LoRA/PEFT fine-tuning, and metrics (F1, MRR, NDCG, BLEU, ROUGE)."
        ),
    ),
    _KnowledgeTopic(
        title="Data Structures & Algorithms (DSA) Roadmap",
        phrases=("start dsa", "dsa concepts", "dsa roadmap", "data structures and algorithms", "leetcode", "coding interview"),
        keywords=("dsa", "algorithm", "algorithms", "leetcode", "dynamic", "binary", "quicksort", "mergesort", "dijkstra", "bfs", "dfs", "heap", "trie"),
        answer=(
            "DSA Learning Roadmap for High Career Growth:\n\n"
            "1. Foundations & Complexity Analysis (Week 1-2):\n"
            "   - Master Big-O time & space complexity (`O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n²)`), recursion call stacks, and bit basics.\n"
            "   - Arrays & Strings: Two Pointers, Sliding Window, Prefix Sums, and Kadane's algorithm.\n\n"
            "2. Core Linear & Hashing Structures (Week 3-4):\n"
            "   - HashMaps & HashSets (frequency counting, `O(1)` average lookup).\n"
            "   - Linked Lists (fast/slow pointers), Monotonic Stacks & FIFO Queues.\n\n"
            "3. Searching, Sorting & Trees (Week 5-7):\n"
            "   - Binary Search (`O(log n)`) on sorted arrays and Binary Search on Answer.\n"
            "   - Sorting: MergeSort guaranteed `O(n log n)`, QuickSort average `O(n log n)` / worst `O(n²)`.\n"
            "   - Binary Trees & BSTs (DFS preorder/inorder/postorder, BFS level-order) + Min/Max Heaps (`O(log n)` push/pop).\n\n"
            "4. Graphs & Dynamic Programming (Week 8-12):\n"
            "   - Graphs: BFS (shortest unweighted path), DFS, Topological Sort, Union-Find (DSU), Dijkstra's algorithm.\n"
            "   - Dynamic Programming: 1D DP, 0/1 Knapsack, LCS, grid paths (memoization -> bottom-up tabulation)."
        ),
    ),
    _KnowledgeTopic(
        title="REST APIs, HTTP Status Codes, JWT Auth & Web Security",
        phrases=("rest api", "status code", "jwt authentication", "access and refresh token", "cors", "csrf", "sql injection", "password hashing"),
        keywords=("rest", "http", "https", "jwt", "oauth", "cors", "csrf", "xss", "bcrypt", "argon2", "authentication", "authorization"),
        answer=(
            "**REST APIs, JWT Auth & Web Security:**\n"
            "• **HTTP Methods:** `GET` (safe/idempotent read), `POST` (create), `PUT` (idempotent full replace), `PATCH` (partial update), `DELETE` (idempotent remove).\n"
            "• **Key Status Codes:** `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized` (unauthenticated), `403 Forbidden` (no permission), `404 Not Found`, `429 Too Many Requests`, `500 Server Error`.\n"
            "• **JWT Authentication:** Compact signed token (`Header.Payload.Signature`). Keep access tokens short-lived, rotate refresh tokens on refresh, and blacklist on logout.\n"
            "• **Security Essentials:** Hash passwords with **Argon2** or **PBKDF2** (never MD5/Base64), use parameterized ORM queries against SQL injection, enforce RBAC & tenant isolation on backend APIs, and restrict CORS origins."
        ),
    ),
    _KnowledgeTopic(
        title="React, Hooks, TypeScript & Frontend Architecture",
        phrases=("react hooks", "useeffect", "usestate", "usememo", "usecallback", "virtual dom", "event loop", "typescript"),
        keywords=("react", "hooks", "useeffect", "usestate", "usememo", "typescript", "javascript", "closure", "promises", "tailwind"),
        answer=(
            "**Modern React, Hooks & Frontend Fundamentals:**\n"
            "• **`useState` vs `useRef`:** `useState` updates UI and triggers re-renders; `useRef` holds mutable values (or DOM nodes) across renders *without* re-rendering.\n"
            "• **`useEffect`:** Synchronizes side effects (fetching, subscriptions, timers) after commit and cleans up via its returned function.\n"
            "• **`useMemo` & `useCallback`:** Memoize expensive derived values and stable function references to prevent unnecessary child re-renders.\n"
            "• **JS Event Loop:** Call stack runs synchronous code first -> **Microtask Queue** (`Promise.then`, `queueMicrotask`) drains completely -> **Macrotask Queue** (`setTimeout`, I/O) runs next."
        ),
    ),
    _KnowledgeTopic(
        title="Docker, Kubernetes, Git & CI/CD",
        phrases=("docker vs vm", "dockerfile", "kubernetes", "git merge vs rebase", "git rebase", "ci/cd"),
        keywords=("docker", "container", "containers", "kubernetes", "k8s", "rebase", "merge", "git", "cicd", "nginx"),
        answer=(
            "**Docker, Kubernetes & Git Essentials:**\n"
            "• **Docker Containers vs VMs:** Containers share the host OS kernel and isolate processes/dependencies (~MBs, ms startup), whereas VMs virtualize full guest OS kernels (~GBs).\n"
            "• **Kubernetes (K8s):** Orchestrates containers at scale using Pods (smallest deployable unit), Deployments (rolling updates/replicas), Services (stable networking), and Ingress.\n"
            "• **Git Merge vs Rebase:** `git merge` preserves true branch history with a merge commit; `git rebase` replays commits linearly onto another branch tip (clean history, never rebase shared `main` commits)."
        ),
    ),
    _KnowledgeTopic(
        title="OOP Pillars & SOLID Design Principles",
        phrases=("oop concepts", "solid principles", "polymorphism", "encapsulation", "abstraction", "inheritance"),
        keywords=("oop", "polymorphism", "inheritance", "encapsulation", "abstraction", "solid"),
        answer=(
            "**OOP Pillars & SOLID Principles:**\n"
            "• **4 Pillars of OOP:**\n"
            "  1. **Encapsulation:** Bundling state & methods while hiding internal invariants.\n"
            "  2. **Abstraction:** Exposing clean interfaces while hiding implementation complexity.\n"
            "  3. **Inheritance:** Reusing/extending base class contracts (`is-a`).\n"
            "  4. **Polymorphism:** Uniform interface acting cleanly across concrete implementations (method overriding/duck typing).\n"
            "• **SOLID:** **S**ingle Responsibility, **O**pen/Closed, **L**iskov Substitution, **I**nterface Segregation, **D**ependency Inversion."
        ),
    ),
    _KnowledgeTopic(
        title="Operating Systems & Concurrency (Processes, Threads, Deadlocks)",
        phrases=("process vs thread", "deadlock conditions", "mutex vs semaphore", "virtual memory"),
        keywords=("deadlock", "mutex", "semaphore", "thread", "threads", "process", "concurrency", "os"),
        answer=(
            "**Operating Systems & Concurrency:**\n"
            "• **Process vs Thread:** Processes have isolated memory spaces; threads share the parent process's heap/code/file descriptors while keeping separate stacks and registers.\n"
            "• **Mutex vs Semaphore:** A Mutex enforces exclusive ownership by 1 thread at a time (`lock`/`unlock`); a Semaphore is a counting signal allowing up to `N` concurrent resource accesses.\n"
            "• **4 Deadlock Coffman Conditions:** Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait (break any one—like consistent lock ordering—to prevent deadlocks)."
        ),
    ),
    _KnowledgeTopic(
        title="Computer Networking (TCP vs UDP, DNS, TLS, WebSockets)",
        phrases=("tcp vs udp", "how dns works", "https tls", "websocket vs http"),
        keywords=("tcp", "udp", "dns", "tls", "websocket", "websockets", "osi", "latency"),
        answer=(
            "**Computer Networking Fundamentals:**\n"
            "• **TCP vs UDP:** TCP provides reliable, ordered, congestion-controlled byte streams (HTTP, SSH, PostgreSQL). UDP provides low-latency, connectionless datagrams without retransmission overhead (DNS, WebRTC video/audio, gaming).\n"
            "• **WebSockets vs HTTP:** Standard HTTP is request-response; WebSockets upgrade over HTTP (`101 Switching Protocols`) for full-duplex persistent real-time messaging (like NEXORA Chat).\n"
            "• **DNS + TLS:** DNS resolves domain names to IPs -> TCP 3-way handshake (`SYN`, `SYN-ACK`, `ACK`) -> TLS negotiates asymmetric keys to exchange a symmetric session key (AES-GCM)."
        ),
    ),
    _KnowledgeTopic(
        title="System Design & Scalable Architecture",
        phrases=("system design", "cap theorem", "load balancer", "rate limiting", "message queue"),
        keywords=("scalable", "architecture", "microservice", "microservices", "caching", "redis", "sharding", "cap", "cdn", "celery"),
        answer=(
            "**System Design Mastery Guide:**\n"
            "1. **Traffic & Availability:** DNS -> CDN (static/edge) -> L4/L7 Load Balancers -> stateless app servers.\n"
            "2. **Data & Caching:** Primary-replica SQL reads, composite indexing, horizontal sharding when write-bound, Redis cache-aside with TTL invalidation, and Token Bucket / Sliding Window rate limiting.\n"
            "3. **Async & Resilience:** Offload heavy jobs (AI embeddings, emails, resume parsing) to Celery + Redis/Kafka with idempotency keys and exponential backoff retries.\n"
            "4. **CAP Theorem:** Under a network partition (`P`), a distributed store trades strong **Consistency (`C`)** vs **Availability (`A`)**."
        ),
    ),
    _KnowledgeTopic(
        title="Resume, ATS Optimization, Interviews & Career Strategy",
        phrases=("improve resume", "ats screening", "mock interview", "backend interview", "star method", "salary negotiation"),
        keywords=("resume", "cv", "ats", "interview", "hr", "behavioral", "salary", "negotiation", "career", "portfolio", "fresher"),
        category="CAREER",
        answer=(
            "**Resume, ATS & Interview Preparation Guide:**\n"
            "• **ATS-Ready Resume Bullets:** Use *Action Verb + Technical Stack + Measurable Impact* (e.g., `'Reduced PostgreSQL query latency by 45% via composite indexing and Redis caching'`).\n"
            "• **Technical & Backend Interviews:** Clarify constraints -> give brute-force -> optimize time/space complexity -> verify edge cases -> design clean DB schemas & REST endpoints.\n"
            "• **Behavioral Rounds (STAR):** **S**ituation (15%) -> **T**ask (15%) -> **A**ction YOU drove (50%) -> **R**esult with metrics (20%).\n"
            "• **NEXORA Tools:** Try **Skill Gap** to inspect missing role skills, **Resume Studio** to export a clean PDF, or **Mock Interview** above to practice scored Q&A."
        ),
    ),
]

_TOPIC_VEC_CACHE: list[tuple[_KnowledgeTopic, list[float]]] | None = None


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9_+#.-]+", (text or "").lower()))


def _get_topic_vectors() -> list[tuple[_KnowledgeTopic, list[float]]]:
    global _TOPIC_VEC_CACHE
    if _TOPIC_VEC_CACHE is None:
        cached: list[tuple[_KnowledgeTopic, list[float]]] = []
        for topic in _KNOWLEDGE_BASE:
            desc = f"{topic.title}. {' '.join(topic.phrases)} {' '.join(topic.keywords)}"
            vec, _ = compute_embedding(desc)
            cached.append((topic, vec))
        _TOPIC_VEC_CACHE = cached
    return _TOPIC_VEC_CACHE


def _read_env_fallback(key: str) -> str:
    """Allow reading updated `.env` values even without manually re-exporting OS vars."""
    if "pytest" in sys.modules:
        return ""
    val = (os.environ.get(key) or "").strip()
    if val:
        return val
    try:
        env_path = Path(settings.BASE_DIR).parent / ".env"
        if env_path.exists():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                stripped = line.strip()
                if not stripped or stripped.startswith("#") or "=" not in stripped:
                    continue
                k, v = stripped.split("=", 1)
                if k.strip() == key:
                    return v.strip().strip('"').strip("'")
    except Exception:
        pass
    return ""


def _resolve_llm_config() -> tuple[str, str, str]:
    api_key = (getattr(settings, "LLM_API_KEY", "") or "").strip() or _read_env_fallback("LLM_API_KEY")
    provider = (getattr(settings, "LLM_PROVIDER", "") or "").strip().lower() or _read_env_fallback("LLM_PROVIDER").lower()
    model = (getattr(settings, "LLM_MODEL", "") or "").strip() or _read_env_fallback("LLM_MODEL")

    if api_key and (not provider or provider == "none"):
        if api_key.startswith(("AIza", "AQ.")):
            provider = "gemini"
        elif api_key.startswith("gsk_"):
            provider = "groq"
        elif api_key.startswith("sk-or-"):
            provider = "openrouter"
        elif api_key.startswith("sk-"):
            provider = "openai"

    return provider or "none", api_key, model


def _build_domain_guidance(prompt: str, profile_data: dict | None = None) -> str:
    """
    Match the user's exact question against structured CS, Software Engineering,
    Career Role, AI/ML, and Interview knowledge entries using phrase/keyword scoring
    with SentenceTransformer semantic fallback so answers remain accurate offline.
    """
    raw = (prompt or "").strip()
    q = raw.lower()
    q_tokens = _tokenize(q)
    detected_skills = extract_skills_from_text(prompt)
    user_skills = (profile_data or {}).get("skills") or []
    career_goal = (profile_data or {}).get("career_goal") or ""

    scored: list[tuple[float, _KnowledgeTopic]] = []
    for topic in _KNOWLEDGE_BASE:
        score = 0.0
        for ph in topic.phrases:
            if ph in q:
                score += 8.0
        for kw in topic.keywords:
            if kw in q_tokens or (len(kw) >= 4 and kw in q):
                score += 3.0
        if score > 0:
            scored.append((score, topic))

    # Semantic similarity fallback across curated topics when literal tokens miss phrasing
    if not scored and raw:
        try:
            q_vec, _ = compute_embedding(raw)
            best_sem = 0.0
            best_topic: _KnowledgeTopic | None = None
            for topic, vec in _get_topic_vectors():
                sim = cosine_similarity(q_vec, vec)
                if sim > best_sem:
                    best_sem = sim
                    best_topic = topic
            if best_topic and best_sem >= 0.40:
                scored.append((best_sem * 10.0, best_topic))
        except Exception as exc:
            logger.debug("Semantic fallback skipped: %s", exc)

    scored.sort(key=lambda item: item[0], reverse=True)

    sections: list[str] = []
    if scored:
        top_score, top_topic = scored[0]
        sections.append(top_topic.answer)
        if len(scored) > 1 and scored[1][0] >= max(6.0, top_score - 3.0):
            sections.append(scored[1][1].answer)
    else:
        sections.append(
            f"I could not find a built-in offline answer for: \"{raw}\".\n\n"
            "Right now NEXORA Career AI is running in **offline mode** (no live LLM API key connected yet), so open-ended questions outside built-in topics need a free LLM API key.\n\n"
            "**Built-in Offline Topics You Can Ask Anytime:**\n"
            "• Career Roles: Data Engineer, Data Scientist/Analyst, AI/ML Engineer, Full Stack/Backend/Frontend, DevOps/Cloud/SRE, QA/SDET, Cybersecurity, Mobile, UI/UX, Product Manager\n"
            "• CS & Coding: DSA Roadmap, Complexity, Python, React/JS/TS, OOP/SOLID, OS/Concurrency, Networks, System Design\n"
            "• Data & AI: SQL JOINs, ACID/Indexing, SQL vs NoSQL, Overfitting/ML Metrics, NLP/Transformers/RAG\n"
            "• Job Prep: ATS Resume Bullets, STAR Behavioral Rounds, Salary Negotiation\n\n"
            "**Enable Full Open-Domain AI (Free):** Add `LLM_PROVIDER=gemini` and your free Google AI Studio `LLM_API_KEY` (https://aistudio.google.com/app/apikey) or Groq key (`LLM_PROVIDER=groq`, https://console.groq.com/keys) in `.env`."
        )

    if detected_skills:
        sections.append(f"Topics / Skills Detected in Your Question: {', '.join(detected_skills)}")

    if user_skills:
        sections.append(
            f"Your Career Passport Skills ({len(user_skills)}): {', '.join(user_skills[:8])}"
            + (f" — Target Goal: {career_goal}" if career_goal else "")
        )

    return "\n\n".join(sections)


def _call_openai_compatible(
    url: str,
    api_key: str,
    model_name: str,
    prompt: str,
    context_summary: str,
    history: list[dict] | None,
    provider_label: str,
) -> dict | None:
    messages: list[dict[str, str]] = [
        {
            "role": "system",
            "content": (
                "You are NEXORA Career AI, an accurate, helpful engineering and career coach. "
                "Answer the user's exact question directly, clearly, and factually using well-structured bullet points. "
                "Do not fabricate personal work history. User profile context: " + (context_summary or "None")
            ),
        }
    ]
    for item in (history or [])[-6:]:
        role = "assistant" if item.get("sender") == "ASSISTANT" else "user"
        content = (item.get("content") or "").strip()
        if content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": prompt})

    try:
        resp = httpx.post(
            url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={"model": model_name, "messages": messages, "temperature": 0.3},
            timeout=25.0,
        )
        if resp.status_code == 200:
            text = resp.json()["choices"][0]["message"]["content"]
            return {"reply": text, "provider": f"{provider_label}:{model_name}"}
        logger.warning("%s API returned status %s: %s", provider_label, resp.status_code, resp.text[:200])
    except Exception as exc:
        logger.warning("%s API call failed: %s", provider_label, exc)
    return None


def _call_gemini(
    api_key: str,
    model: str,
    prompt: str,
    context_summary: str,
    history: list[dict] | None,
) -> dict | None:
    system_prompt = (
        "You are NEXORA Career AI, an accurate, helpful software engineering and career advisor. "
        "Answer the user's exact question directly, factually, and clearly with structured bullets. "
        "Never fabricate user experience. Profile context: " + (context_summary or "None")
    )
    history_lines = []
    for item in (history or [])[-6:]:
        speaker = "Assistant" if item.get("sender") == "ASSISTANT" else "User"
        content = (item.get("content") or "").strip()
        if content:
            history_lines.append(f"{speaker}: {content}")
    transcript = "\n".join(history_lines)
    full_input = f"{system_prompt}\n\n{transcript}\nUser: {prompt}".strip()

    # Fast free-tier default first with clean fallback across current Gemini models
    candidates = [model] if model else ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-4-hydrogen"]
    if model and "gemini-3.5-flash-lite" not in candidates:
        candidates.append("gemini-3.5-flash-lite")
    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}

    for chosen in candidates:
        # 1. Try current v1 Interactions API
        try:
            inter_resp = httpx.post(
                "https://generativelanguage.googleapis.com/v1/interactions",
                headers=headers,
                json={"model": chosen, "input": full_input, "store": False},
                timeout=12.0,
            )
            if inter_resp.status_code == 200:
                data = inter_resp.json()
                text = data.get("output_text")
                if not text:
                    for step in reversed(data.get("steps", [])):
                        if step.get("type") == "model_output":
                            parts = [c.get("text", "") for c in step.get("content", []) if c.get("type") == "text"]
                            text = "\n".join(p for p in parts if p).strip()
                            if text:
                                break
                if text:
                    return {"reply": text, "provider": f"gemini:{chosen}"}
            else:
                logger.debug("Gemini interactions (%s) returned %s", chosen, inter_resp.status_code)
        except Exception as exc:
            logger.debug("Gemini v1 interactions fallback for %s: %s", chosen, exc)

        # 2. Fallback to v1beta generateContent with identical model string
        try:
            gc_resp = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{chosen}:generateContent",
                headers=headers,
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": f"{transcript}\n\n{prompt}".strip()}]}],
                    "generationConfig": {"temperature": 0.3},
                },
                timeout=12.0,
            )
            if gc_resp.status_code == 200:
                text = gc_resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return {"reply": text, "provider": f"gemini:{chosen}"}
            logger.warning("Gemini generateContent (%s) status %s: %s", chosen, gc_resp.status_code, gc_resp.text[:200])
        except Exception as exc:
            logger.warning("Gemini call failed for %s: %s", chosen, exc)
    return None


def generate_career_ai_reply(
    prompt: str,
    context_summary: str = "",
    profile_data: dict | None = None,
    history: list[dict] | None = None,
) -> dict:
    """
    Configurable live LLM provider interface (Gemini / Groq / OpenRouter / OpenAI)
    with semantic + rule-based technical & career guidance fallback when offline.
    """
    provider, api_key, model = _resolve_llm_config()

    if api_key:
        if provider == "gemini":
            res = _call_gemini(api_key, model, prompt, context_summary, history)
            if res:
                return res
        elif provider == "groq":
            res = _call_openai_compatible(
                "https://api.groq.com/openai/v1/chat/completions",
                api_key,
                model or "llama-3.3-70b-versatile",
                prompt,
                context_summary,
                history,
                "groq",
            )
            if res:
                return res
        elif provider == "openrouter":
            res = _call_openai_compatible(
                "https://openrouter.ai/api/v1/chat/completions",
                api_key,
                model or "meta-llama/llama-3.3-70b-instruct:free",
                prompt,
                context_summary,
                history,
                "openrouter",
            )
            if res:
                return res
        elif provider == "openai":
            res = _call_openai_compatible(
                "https://api.openai.com/v1/chat/completions",
                api_key,
                model or "gpt-4o-mini",
                prompt,
                context_summary,
                history,
                "openai",
            )
            if res:
                return res

    reply_text = _build_domain_guidance(prompt, profile_data=profile_data)
    return {"reply": reply_text, "provider": "nexora_career_coach"}


def generate_structured_ai_text(prompt: str, context_summary: str = "") -> str | None:
    """Call configured live LLM when available; return None in offline/test mode."""
    provider, api_key, model = _resolve_llm_config()
    if not api_key or provider == "none":
        return None
    if provider == "gemini":
        res = _call_gemini(api_key, model, prompt, context_summary, None)
        return res["reply"] if res else None
    if provider == "groq":
        res = _call_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            api_key,
            model or "llama-3.3-70b-versatile",
            prompt,
            context_summary,
            None,
            "groq",
        )
        return res["reply"] if res else None
    if provider == "openrouter":
        res = _call_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            api_key,
            model or "meta-llama/llama-3.3-70b-instruct:free",
            prompt,
            context_summary,
            None,
            "openrouter",
        )
        return res["reply"] if res else None
    if provider == "openai":
        res = _call_openai_compatible(
            "https://api.openai.com/v1/chat/completions",
            api_key,
            model or "gpt-4o-mini",
            prompt,
            context_summary,
            None,
            "openai",
        )
        return res["reply"] if res else None
    return None
