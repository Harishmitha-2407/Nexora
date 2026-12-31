# System Architecture

SmartATS follows a modular, service-oriented multi-tenant architecture:

1. **Client Layer:** React 18 SPA split into Public Job Board, Candidate Portal (`/candidate/*`), and Recruiter/Admin Portal (`/app/*`).
2. **API & Security Layer:** Django REST Framework with JWT authentication (`SimpleJWT` + token rotation & blacklisting), rate throttling, `CorrelationIdMiddleware`, and tenant-aware RBAC permissions (`apps/accounts/permissions.py`).
3. **Service Layer:** Transactional domain services (`@transaction.atomic`, `select_for_update()`) isolate business rules from HTTP transport views.
4. **Asynchronous Worker Layer:** Celery + Redis executes resume parsing, embedding computation, batch AI ranking, SMTP delivery with retries, and Celery Beat scheduled maintenance tasks.
5. **Private Storage Layer:** Uploaded resumes, logos, and generated offer PDFs reside outside public HTTP roots and are streamed strictly through permission-validated endpoints.
