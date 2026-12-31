# NEXORA — AI-Powered Professional Networking, Career Discovery & Smart Recruitment Ecosystem

**Tagline:** *Your Career. Your Network. Your Future.*

NEXORA unifies four full-stack experiences in one multi-tenant, real-time platform:
1. **Professional Networking & Communities** (Career Passport, Connections, Follows, Endorsements, Personalized Social Feed, Polls, Groups, Events, Real-Time WebSocket Messaging)
2. **Job & Company Discovery** (Advanced Job Filters, Saved Jobs, Job Alerts, Company Pages, Verified Reviews, Real Aggregated Salary Insights, Referral Network)
3. **AI Career Intelligence & Fresher Launchpad** (AI Career Assistant, Resume Analyzer, Resume Studio PDF Export, Skill Gap Navigator, Career Roadmaps, AI Mock Interviews, Career Readiness Indicator, Project Portfolio & Career Challenges)
4. **Enterprise Recruiter Studio & ATS** (10-Stage Kanban Pipeline, Talent Pools, Explainable Sentence-Transformers Matching, Conflict-Checked Interviews, Offer Workflows & PDF Letters, Analytics & Exports, Moderation & Audit Logs)

---

## Tech Stack (Pinned)
- **Frontend:** React 18.3.1, TypeScript 5.7.2, Vite 6.0.5, Tailwind CSS 3.4.17, Framer Motion 11.15.0, GSAP 3.12.5, Zustand 5.0.2, TanStack Query 5.62.7, React Hook Form + Zod, Recharts 2.15.0, React Big Calendar, Lucide React
- **Backend & Real-Time:** Python 3.11, Django 5.1.4, Django REST Framework 3.15.2, Django Channels 4.2.0 + Daphne 4.1.2 (ASGI WebSockets), SimpleJWT 5.4.0, Celery 5.4.0, Redis 7, PostgreSQL 16
- **AI / NLP:** Sentence Transformers 3.3.1 (`all-MiniLM-L6-v2`), PyTorch, Scikit-learn, spaCy 3.8.3, PyMuPDF, pdfplumber, python-docx, Tesseract OCR, ReportLab, OpenPyXL, Pluggable LLM Provider (`LLM_PROVIDER=openai|gemini|none` with deterministic NLP fallback)
- **Quality & Infra:** Docker & Docker Compose, Nginx, Swagger/OpenAPI (`/api/docs/`), Pytest, Vitest + React Testing Library, Playwright

---

## Quick Start

### Option 1: Docker Compose (PostgreSQL + Redis + Daphne ASGI + Celery + React + Nginx)
```bash
cp .env.example .env
docker compose build backend frontend
docker compose up -d
```
- **Nginx Gateway:** http://localhost:8080
- **Frontend:** http://localhost:5173
- **Backend API & Swagger:** http://localhost:8000/api/docs/
- **Mailpit Dev Inbox:** http://localhost:8025

### Option 2: Local Development (Windows `cmd.exe` or PowerShell)

#### Terminal 1 — Backend (Daphne ASGI / WebSockets + REST)
```bat
cd /d "E:\AI-powered Smart Recruitment & ATS Platform\backend"
.venv\Scripts\activate.bat
set USE_POSTGRES_FOR_TESTS=0
set TEST_SQLITE_PATH=E:\AI-powered Smart Recruitment & ATS Platform\backend\local_dev.sqlite3
set DJANGO_SETTINGS_MODULE=config.settings.test
python manage.py migrate
python manage.py seed_data
daphne -b 0.0.0.0 -p 8001 config.asgi:application
```

#### Terminal 2 — Frontend (React + Vite)
```bat
cd /d "E:\AI-powered Smart Recruitment & ATS Platform\frontend"
set VITE_API_BASE_URL=http://localhost:8001/api/v1
npm.cmd run dev -- --port 5174
```

---

## Demo Accounts (Seeded via `seed_data`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@smartats.local` | `Admin@12345` |
| **Company Admin** | `companyadmin@smartats.local` | `Demo@12345` |
| **Recruiter** | `recruiter@smartats.local` | `Demo@12345` |
| **Hiring Manager** | `hiringmanager@smartats.local` | `Demo@12345` |
| **Interviewer** | `interviewer@smartats.local` | `Demo@12345` |
| **Job Seeker / Candidate** | `candidate@smartats.local` | `Demo@12345` |
| **Career Mentor** | `mentor@nexora.local` | `Demo@12345` |

---

## Testing Commands
```bat
:: Backend (8 Pytest integration suites)
cd /d "E:\AI-powered Smart Recruitment & ATS Platform\backend"
.venv\Scripts\activate.bat
set USE_POSTGRES_FOR_TESTS=0
pytest

:: Frontend (TypeScript build + Vitest + Playwright E2E)
cd /d "E:\AI-powered Smart Recruitment & ATS Platform\frontend"
npm.cmd run build
npm.cmd test
npm.cmd run test:e2e
```
