# API Endpoint Reference

Interactive OpenAPI / Swagger UI is served at `/api/docs/` and raw schema at `/api/schema/`.

## Base Prefix: `/api/v1/`
- `auth/` — Registration (`register/candidate/`, `register/company/`), `login/`, `logout/`, `token/refresh/`, `verify-email/`, `forgot-password/`, `reset-password/`, `change-password/`, `me/`, `sessions/`, `me/data-export/`, `me/delete-request/`, `admin/users/`, `admin/config/`
- `companies/` — `current/`, `current/logo/`, `current/settings/`, `departments/`, `teams/`, `members/`, `platform/`
- `jobs/` — `public/`, `public/{slug}/`, CRUD `/`, `{id}/publish|pause|close|reopen|archive|duplicate/`, `{id}/questions/`
- `candidates/` — `me/`, `me/photo/`, `me/education/`, `me/experience/`, `me/certifications/`, `me/projects/`, `me/consent/`, `saved-searches/`, recruiter search `/`, `{id}/notes/`, `{id}/tags/`, `duplicates/`
- `resumes/` — `upload/`, list/detail `/`, `{id}/reprocess/`, `{id}/parse-result/`, `{id}/download/`
- `matching/` — `jobs/{job_id}/rank/`, `jobs/{job_id}/candidates/`, `candidates/me/recommended-jobs/`, `candidates/{id}/similar/`, `search/semantic/`, `matches/{match_id}/override/`, `skill-taxonomy/`
- `applications/` — submit/list/detail `/`, `{id}/transition/`, `bulk-transition/`, `{id}/withdraw/`, `{id}/assign-recruiter/`, `{id}/history/`
- `interviews/` — CRUD `/`, `{id}/reschedule/`, `{id}/cancel/`, `{id}/attendance/`, `{id}/feedback/`, `calendar/`, `check_conflicts/`
- `offers/` — CRUD `/`, `{id}/submit-approval/`, `{id}/approve/`, `{id}/send/`, `{id}/accept/`, `{id}/reject/`, `{id}/withdraw/`, `{id}/mark-joined/`, `{id}/document/`
- `notifications/` — list `/`, `{id}/read/`, `read-all/`, `preferences/`, `email-templates/`, `email-logs/`
- `analytics/` — `dashboard/`, `reports/`, `export/?export_format=csv|xlsx|pdf`
- `audit/` — read-only filtered `/audit/`
