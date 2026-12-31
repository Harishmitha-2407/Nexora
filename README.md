# NEXORA — AI-Powered Smart Recruitment, Professional Networking & ATS Platform

**Your Career. Your Network. Your Future.**

**NEXORA** is a multi-tenant, full-stack web application combining professional networking, job and company discovery, AI-powered career intelligence, and an end-to-end Applicant Tracking System (ATS) with real-time WebSocket messaging and explainable two-way matching.

---

## Core Modules & Capabilities

### 1. Authentication, RBAC & Multi-Tenant Security
- JWT authentication with refresh token rotation (`djangorestframework-simplejwt`), Argon2 password hashing, email verification, password reset flow, session tracking, and login rate limiting (`RATELIMIT_LOGIN_RATE`).
- Show/hide password visibility toggle (`PasswordInput`) across sign-in, candidate/company registration, password reset, and team-member invite forms.
- Backend-enforced Role-Based Access Control (RBAC) with company-level tenant isolation across 10 roles:
  - `SUPER_ADMIN`, `COMPANY_ADMIN`, `RECRUITER`, `HIRING_MANAGER`, `INTERVIEWER`
  - `CANDIDATE`, `PROFESSIONAL`, `JOB_SEEKER`, `STUDENT_FRESHER`, `CAREER_MENTOR`

### 2. Professional Networking, Career Passport & Communities
- **Career Passport (`/profile`):** Unified profile builder with custom photo studio (cropping, filters, backgrounds, status frames), experience/education timelines, projects, certifications, languages, career readiness indicator, PDF export, and granular privacy/visibility settings.
- **Social & Networking (`/network`, `/discover`):** LinkedIn-style post composer (text, images, video, documents, polls, hashtags, mentions), reactions, comments, bookmarks, connections/followers, endorsements, communities, company reviews, salary insights, referral network, and role-protected **Career Events** (created by recruiters/admins, applied to by candidates/members).
- **Real-Time Messaging (`/messages`):** Persistent 1:1 conversations, read receipts, attachments, and WebSocket delivery via Django Channels + Daphne + Redis.

### 3. AI Career Intelligence, Resume Studio & Fresher Launchpad
- **AI Career Assistant (`/career-ai`):** Conversational assistant supporting configurable LLM integration (`LLM_PROVIDER=gemini|openai|none`, tested with Google AI Studio Gemini) with automatic deterministic domain fallback, plus a collapsible right-side session history panel (create, rename, delete).
- **Resume Parsing & ATS Check (`/candidate/resumes` & Resume Studio):** Asynchronous PDF/DOCX extraction (`PyMuPDF`, `pdfplumber`, `python-docx`, optional `pytesseract` OCR) with category-by-category ATS completeness scoring, missing item diagnostics, role alignment, multi-version resume management, and PDF template export.
- **Skill Gap Navigator, Career Roadmap & Mock Interviews:** Structured gap analysis, milestone roadmaps, and interactive technical/HR/behavioral mock interviews.
- **Fresher Launchpad (`/launchpad`) & Brain Games (`/candidate/games`):** Project portfolio builder (with full CRUD) and interactive technical/aptitude brain games with daily streak tracking, reminder notifications, and leaderboards.

### 4. Job Discovery, ATS Pipeline & NEXORA SmartMatch
- **NEXORA SmartMatch (`/smartmatch` & `/app/smartmatch`):** Asynchronous two-way matching engine powered by Sentence Transformers (`all-MiniLM-L6-v2`), skill normalization, experience/location/work-mode scoring, explainable score breakdowns, job alerts, and privacy-aware recruiter actions (`Shortlist`, `Talent Pool`, `Note`, consent-checked `Invite to Apply`, and stage-safe `Move to Pipeline` / `In Pipeline`).
- **Recruiter Studio & ATS (`/app/*`):**
  - Real database-backed analytics dashboard & CSV/Excel/PDF report exports.
  - Full job lifecycle (`Draft`, `Published`, `Paused`, `Closed`, `Archived`, `Duplicate`) and public job board (`/jobs`, `/jobs/:slug`).
  - Drag-and-drop Hiring Pipeline Kanban with validated backend state transitions.
  - Interview scheduling with conflict detection, time zones, calendar views, and structured evaluation scorecards.
  - Offer creation, approval workflow, PDF generation, and acceptance/rejection tracking.
  - Admin Console, Content/Job Moderation, and full Audit Logs (`/app/admin`, `/app/moderation`, `/app/audit`).

---

## Technology Stack (Pinned Versions)

### Frontend (`frontend/package.json`)
- **Framework:** React `18.3.1`, TypeScript `5.7.2`, Vite `6.0.5`
- **Styling & Animations:** Tailwind CSS `3.4.17`, Framer Motion `11.15.0`, GSAP `3.12.5`, Lucide React `0.468.0`
- **State, Forms & Routing:** React Router `6.28.1`, TanStack Query `5.62.7`, Zustand `5.0.2`, React Hook Form `7.54.2`, Zod `3.24.1`, Axios `1.7.9`
- **Data Viz & Calendar:** Recharts `2.15.0`, React Big Calendar `1.15.0`
- **Testing:** Vitest `2.1.8`, React Testing Library `16.1.0`, Playwright `1.49.1`

### Backend & AI (`backend/requirements/`)
- **Web & API:** Python `3.11`, Django `5.1.4`, Django REST Framework `3.15.2`, `djangorestframework-simplejwt` `5.4.0`, `django-filter` `24.3`, `drf-spectacular` `0.28.0`, `argon2-cffi` `23.1.0`
- **Real-Time & Async:** Django Channels `4.2.0`, `channels-redis` `4.2.1`, Daphne `4.1.2`, Celery `5.4.0`, `django-celery-beat` `2.7.0`, Redis `5.2.1`
- **Database:** PostgreSQL (`psycopg[binary]` `3.2.3`)
- **AI / NLP & Parsing:** `sentence-transformers` `3.3.1` (`all-MiniLM-L6-v2`), `torch` (`>=2.5.1,<2.6.0`), `scikit-learn` `1.6.0`, `spacy` `3.8.3`, `pymupdf` `1.25.1`, `pdfplumber` `0.11.4`, `python-docx` `1.1.2`, `pytesseract` `0.3.13`, `pdf2image` `1.17.0`, `Pillow` `11.0.0`, `reportlab` `4.2.5`, `openpyxl` `3.1.5`
- **Quality:** `pytest` `8.3.4`, `pytest-django` `4.9.0`, `ruff` `0.8.4`

### Infrastructure (`docker-compose.yml`)
- Docker & Docker Compose (`postgres:16-alpine`, `redis:7-alpine`, `axllent/mailpit:v1.21`, `nginx:1.27-alpine`)

---

## Project Structure

```text
.
├── backend/
│   ├── apps/
│   │   ├── accounts/        # Custom User, RBAC roles, JWT auth, email verification
│   │   ├── ai_matching/     # Semantic matching & candidate search
│   │   ├── analytics/       # Dashboard KPIs, hiring funnel & CSV/XLSX/PDF exports
│   │   ├── applications/    # Applications, state machine, screening answers & history
│   │   ├── audit/           # Immutable audit trail logs
│   │   ├── candidates/      # Candidate profiles, skills, projects, privacy & consent
│   │   ├── career_ai/       # AI Career Assistant, Skill Gap, Roadmap, Mock Interviews
│   │   ├── common/          # Permissions, exceptions, seed_data command, health check
│   │   ├── communities/     # Groups, discussions, career events & registrations
│   │   ├── companies/       # Multi-tenant companies, departments, teams & reviews
│   │   ├── integrations/    # External calendar / provider integration hooks
│   │   ├── interviews/      # Conflict-safe interview scheduling & scorecards
│   │   ├── jobs/            # Job lifecycle, filters, saved jobs, referrals
│   │   ├── messaging/       # Real-time WebSocket & REST 1:1 messaging
│   │   ├── moderation/      # Reports & admin moderation workflows
│   │   ├── networking/      # Connections, followers, endorsements
│   │   ├── notifications/   # Multi-channel notifications & email delivery logs
│   │   ├── offers/          # Offer approvals, salary details & PDF offer letters
│   │   ├── profiles/        # Career Passport, readiness score & privacy settings
│   │   ├── resumes/         # Resume upload, PDF/DOCX/OCR parsing & ATS check
│   │   ├── smartmatch/      # Automated two-way job & candidate recommendations
│   │   └── social/          # LinkedIn-style feed posts, media, polls, bookmarks
│   ├── config/              # Django settings (base/dev/test), ASGI/WSGI, Celery, URLs
│   ├── requirements/        # base.txt, dev.txt, prod.txt
│   ├── Dockerfile
│   └── manage.py
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client, token refresh & endpoint definitions
│   │   ├── components/      # Reusable design system & UI primitives (PasswordInput, etc.)
│   │   ├── context/         # AuthContext, ToastContext
│   │   └── features/        # Feature modules (auth, career-ai, smartmatch, games, etc.)
│   ├── package.json
│   └── vite.config.ts
├── nginx/
│   └── nginx.conf
├── docs/
├── docker-compose.yml
└── .env.example
```

---

## Quick Start

### 1. Environment Configuration
Copy the environment template and update secrets/keys as needed:

```bash
# Linux / macOS / Git Bash
cp .env.example .env
```

```cmd
:: Windows Command Prompt
copy .env.example .env
```

Optional AI Assistant keys in `.env`:
```env
LLM_PROVIDER=gemini   # options: gemini | openai | none (deterministic fallback)
LLM_API_KEY=your_api_key_here
LLM_MODEL=gemini-2.5-flash
```

---

### Option A: Docker Compose (Full Production-Like Stack)
Starts PostgreSQL 16, Redis 7, Mailpit, Django + Daphne ASGI, Celery Worker, Celery Beat, React Vite frontend, and Nginx:

```bash
docker compose build backend frontend
docker compose up -d
```

**Service URLs:**
- **Nginx Gateway:** http://localhost:8080
- **Frontend App:** http://localhost:5173
- **Backend API & Swagger Docs:** http://localhost:8000/api/docs/
- **Mailpit Dev Inbox:** http://localhost:8025

---

### Option B: Local Development (Windows)

#### 1. Backend (Daphne ASGI + WebSockets + REST)
```cmd
cd /d backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements\dev.txt

set USE_POSTGRES_FOR_TESTS=0
set TEST_SQLITE_PATH=%CD%\local_dev.sqlite3
set DJANGO_SETTINGS_MODULE=config.settings.test

python manage.py migrate
python manage.py seed_data
daphne -b 0.0.0.0 -p 8001 config.asgi:application
```

#### 2. Frontend (React + Vite)
```cmd
cd /d frontend
npm.cmd install
set VITE_API_BASE_URL=http://localhost:8001/api/v1
npm.cmd run dev -- --host 0.0.0.0 --port 5174
```

- **Local Frontend:** http://localhost:5174
- **Local Backend API:** http://localhost:8001/api/v1
- **Swagger UI:** http://localhost:8001/api/docs/

---

## Demo Accounts (`python manage.py seed_data`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@smartats.local` | `Admin@12345` |
| **Company Admin** | `companyadmin@smartats.local` | `Demo@12345` |
| **Recruiter** | `recruiter@smartats.local` | `Demo@12345` |
| **Hiring Manager** | `hiringmanager@smartats.local` | `Demo@12345` |
| **Interviewer** | `interviewer@smartats.local` | `Demo@12345` |
| **Candidate / Job Seeker** | `candidate@smartats.local` | `Demo@12345` |
| **Career Mentor** | `mentor@nexora.local` | `Demo@12345` |

---

## API Overview (`/api/v1/`)

Interactive OpenAPI schemas are available at `/api/docs/` and `/api/redoc/`:

- `/api/v1/auth/` — Registration, login, JWT refresh, verification, password reset & change
- `/api/v1/profiles/` & `/api/v1/candidates/` — Career Passport, privacy settings, consent records
- `/api/v1/networking/`, `/api/v1/social/`, `/api/v1/communities/`, `/api/v1/messaging/` — Connections, feed, groups/events, messaging
- `/api/v1/companies/` & `/api/v1/jobs/` — Tenants, teams, reviews, job postings, saved jobs & referrals
- `/api/v1/resumes/`, `/api/v1/matching/`, `/api/v1/smartmatch/`, `/api/v1/recruiter/smartmatch/` — Resume parsing, ATS check, semantic matching, SmartMatch recommendations & alerts
- `/api/v1/career-ai/` — Career Assistant sessions, skill gaps, roadmaps & mock interviews
- `/api/v1/applications/`, `/api/v1/interviews/`, `/api/v1/offers/` — ATS pipeline, scheduling, feedback & offers
- `/api/v1/notifications/`, `/api/v1/analytics/`, `/api/v1/moderation/`, `/api/v1/audit/` — Notifications, reports, moderation & audit logs

---

## Running Tests & Builds

### Backend (`pytest`)
```cmd
cd /d backend
.venv\Scripts\activate.bat
set USE_POSTGRES_FOR_TESTS=0
pytest -q
```

### Frontend (`tsc`, `vite build`, `vitest`, `playwright`)
```cmd
cd /d frontend
npm.cmd run build
npm.cmd test -- --run
npm.cmd run test:e2e
```
