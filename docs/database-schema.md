# Database Schema & ER Design

All primary keys are UUIDv4. Financial values use `DECIMAL(12, 2)`. Core models include soft-delete flags (`is_deleted`, `deleted_at`) and audit timestamps (`created_at`, `updated_at`).

## Core Domain Tables
- **accounts:** `User`, `Role`, `Permission`, `UserSession`, `EmailVerificationToken`, `PasswordResetToken`, `SystemConfiguration`, `AccountDeletionRequest`
- **companies:** `Company`, `CompanySettings`, `Department`, `Team`, `CompanyMembership`
- **jobs:** `Job`, `JobSkill`, `ApplicationQuestion`
- **candidates:** `CandidateProfile`, `CandidateSkill`, `Education`, `Experience`, `Certification`, `Project`, `CandidateTag`, `CandidateNote`, `ConsentRecord`, `SavedSearch`
- **resumes:** `Resume`, `ResumeParseResult`, `ResumeProcessingLog`
- **ai_matching:** `SkillTaxonomy`, `AIModelVersion`, `CandidateJobMatch`
- **applications:** `Application`, `ApplicationStatusHistory`, `ApplicationAnswer`
- **interviews:** `Interview`, `InterviewerAssignment`, `InterviewFeedback`
- **offers:** `Offer`
- **notifications:** `EmailTemplate`, `EmailDeliveryLog`, `Notification`, `NotificationPreference`
- **audit:** `AuditLog`
