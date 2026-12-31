export type RoleCode =
  | "SUPER_ADMIN"
  | "COMPANY_ADMIN"
  | "RECRUITER"
  | "HIRING_MANAGER"
  | "INTERVIEWER"
  | "PROFESSIONAL"
  | "JOB_SEEKER"
  | "STUDENT_FRESHER"
  | "CAREER_MENTOR"
  | "CANDIDATE";

export const MEMBER_ROLE_CODES: RoleCode[] = [
  "CANDIDATE",
  "PROFESSIONAL",
  "JOB_SEEKER",
  "STUDENT_FRESHER",
  "CAREER_MENTOR",
];

export const RECRUITER_ROLE_CODES: RoleCode[] = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "RECRUITER",
  "HIRING_MANAGER",
  "INTERVIEWER",
];

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role_code: RoleCode;
  is_active: boolean;
  is_verified: boolean;
  timezone_name: string;
  company_id: string | null;
  company_name: string | null;
  last_login: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface CompanySettings {
  id: string;
  allow_reapplication: boolean;
  reapplication_cooldown_days: number;
  require_offer_approval: boolean;
  data_retention_days: number;
  enable_ocr_parsing: boolean;
  ai_weight_required_skills: string;
  ai_weight_preferred_skills: string;
  ai_weight_semantic: string;
  ai_weight_experience: string;
  ai_weight_education: string;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  description: string;
  industry: string;
  website: string;
  company_size: string;
  location: string;
  has_logo: boolean;
  is_active: boolean;
  settings?: CompanySettings;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  member_count: number;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  department: string | null;
  department_name: string;
  lead: string | null;
  lead_name: string;
  member_count: number;
}

export interface CompanyMember {
  id: string;
  user: string;
  email: string;
  full_name: string;
  phone: string;
  role_code: RoleCode;
  department: string | null;
  department_name: string;
  team: string | null;
  team_name: string;
  job_title: string;
  is_active: boolean;
}

export interface JobSkill {
  id: string;
  name: string;
  canonical_name: string;
  is_required: boolean;
}

export interface ApplicationQuestion {
  id: string;
  question_text: string;
  question_type: "TEXT" | "YES_NO" | "SINGLE_CHOICE" | "NUMBER";
  options: string[];
  is_required: boolean;
  order: number;
}

export type JobStatus = "DRAFT" | "PUBLISHED" | "PAUSED" | "CLOSED" | "ARCHIVED";

export interface Job {
  id: string;
  company: string;
  company_name: string;
  company_slug: string;
  department: string | null;
  department_name: string;
  recruiter: string | null;
  recruiter_name: string;
  hiring_manager: string | null;
  hiring_manager_name: string;
  title: string;
  slug: string;
  description: string;
  responsibilities: string;
  education_requirements: string;
  min_experience: string;
  max_experience: string;
  employment_type: string;
  work_mode: string;
  salary_min: string | null;
  salary_max: string | null;
  currency: string;
  location: string;
  openings_count: number;
  application_deadline: string | null;
  status: JobStatus;
  published_at: string | null;
  closed_at: string | null;
  skills: JobSkill[];
  questions: ApplicationQuestion[];
  applications_count: number;
  created_at: string;
}

export interface CandidateProfile {
  id: string;
  user: string;
  full_name: string;
  username?: string;
  email: string;
  phone: string;
  location: string;
  country?: string;
  city?: string;
  headline: string;
  current_position?: string;
  summary: string;
  career_objective?: string;
  total_experience_years: string;
  has_photo: boolean;
  has_cover?: boolean;
  website_url?: string;
  portfolio_url: string;
  linkedin_url: string;
  github_url: string;
  preferred_locations: string[];
  preferred_employment_type: string;
  preferred_work_mode?: string;
  open_to_work?: boolean;
  is_fresher?: boolean;
  profile_frame?: string;
  profile_tagline?: string;
  is_profile_published?: boolean;
  career_goal?: string;
  technical_interests?: string[];
  areas_of_expertise?: string[];
  languages?: string[];
  achievements?: string[];
  volunteer_experience?: string[];
  publications?: string[];
  awards?: string[];
  courses?: string[];
  professional_memberships?: string[];
  personal_interests?: string[];
  notice_period_days: number | null;
  expected_salary: string | null;
  salary_currency: string;
  skills: {
    id: string;
    name: string;
    canonical_name: string;
    category?: string;
    proficiency_level?: string;
    years_of_experience?: string | null;
    display_order?: number;
  }[];
  education_entries: {
    id: string;
    institution: string;
    degree: string;
    field_of_study: string;
    department?: string;
    specialization?: string;
    start_date: string | null;
    end_date: string | null;
    grade: string;
    description?: string;
    academic_achievements?: string;
  }[];
  experience_entries: {
    id: string;
    company_name: string;
    job_title: string;
    employment_type?: string;
    location: string;
    start_date: string | null;
    end_date: string | null;
    is_current: boolean;
    description: string;
    responsibilities?: string;
    achievements?: string;
    technologies_used?: string[];
    display_order?: number;
  }[];
  certifications: {
    id: string;
    name: string;
    issuing_organization: string;
    issue_date: string | null;
    expiry_date?: string | null;
    credential_url: string;
    achievement_description?: string;
  }[];
  projects: {
    id: string;
    title: string;
    description: string;
    technologies: string[];
    role_and_contribution?: string;
    start_date?: string | null;
    completion_date?: string | null;
    is_team_project?: boolean;
    project_url: string;
    github_url?: string;
    live_demo_url?: string;
    contribution_details?: string;
  }[];
  profile_completeness: number;
  missing_sections?: string[];
  company_tags?: { id: string; name: string }[];
  applications_count?: number;
}

export interface Resume {
  id: string;
  candidate: string;
  version_number: number;
  original_filename: string;
  file_extension: string;
  file_size_bytes: number;
  is_primary: boolean;
  parsing_status: "UPLOADED" | "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  parsing_error: string;
  parse_result?: {
    id: string;
    raw_text: string;
    extracted_name: string;
    extracted_email: string;
    extracted_phone: string;
    extracted_skills: string[];
    extracted_education: { summary?: string }[];
    extracted_experience: { summary?: string }[];
    extracted_companies: string[];
    extracted_job_titles: string[];
    inferred_experience_years: string | null;
    extracted_links: Record<string, string>;
    parser_engine: string;
    ocr_used: boolean;
    is_manually_verified: boolean;
  };
  created_at: string;
}

export interface CandidateJobMatch {
  id: string;
  job: string;
  job_title: string;
  job_slug: string;
  company_name: string;
  candidate: string;
  candidate_name: string;
  candidate_email: string;
  candidate_location: string;
  candidate_experience_years: string;
  model_version_name: string;
  overall_score: string;
  effective_score: string;
  required_skill_score: string;
  preferred_skill_score: string;
  semantic_score: string;
  experience_score: string;
  education_score: string;
  matching_skills: string[];
  missing_required_skills: string[];
  preferred_skills_found: string[];
  experience_gap_notes: string;
  areas_requiring_review: string[];
  explanation_summary: string;
  ai_summary: string;
  suggested_interview_questions: string[];
  overridden_score: string | null;
  override_reason: string;
}

export type ApplicationStatus =
  | "APPLIED"
  | "RESUME_REVIEW"
  | "UNDER_REVIEW"
  | "SCREENING"
  | "SHORTLISTED"
  | "ASSESSMENT"
  | "INTERVIEW"
  | "INTERVIEW_SCHEDULED"
  | "INTERVIEW_COMPLETED"
  | "FINAL_REVIEW"
  | "SELECTED"
  | "OFFERED"
  | "OFFER_SENT"
  | "HIRED"
  | "REJECTED"
  | "WITHDRAWN";

export interface Application {
  id: string;
  candidate: string;
  candidate_name: string;
  candidate_email: string;
  candidate_location: string;
  candidate_experience_years: string;
  job: string;
  job_title: string;
  job_slug: string;
  company_name: string;
  department_id: string | null;
  department_name: string;
  resume: string | null;
  assigned_recruiter: string | null;
  recruiter_name: string;
  cover_letter: string;
  source: string;
  status: ApplicationStatus;
  rejection_reason: string;
  match_score: number | null;
  answers: { id: string; question: string; question_text: string; answer_text: string }[];
  status_history: {
    id: string;
    from_status: string;
    to_status: string;
    changed_by_name: string;
    comment: string;
    created_at: string;
  }[];
  applied_at: string;
}

export interface Interview {
  id: string;
  application: string;
  candidate_id: string;
  candidate_name: string;
  job_id: string;
  job_title: string;
  company_name: string;
  interview_type: "HR" | "TECHNICAL" | "CODING" | "MANAGERIAL" | "FINAL";
  mode: "VIDEO" | "ONSITE" | "PHONE";
  status: "SCHEDULED" | "CONFIRMED" | "RESCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  scheduled_start: string;
  scheduled_end: string;
  timezone_name: string;
  meeting_link: string;
  location: string;
  instructions: string;
  assignments: { id: string; interviewer: string; interviewer_name: string; interviewer_email: string; is_lead: boolean }[];
  feedback_entries: {
    id: string;
    interviewer: string;
    interviewer_name: string;
    technical_rating: number;
    problem_solving_rating: number;
    communication_rating: number;
    experience_rating: number;
    role_competency_rating: number;
    overall_rating: string;
    strengths: string;
    areas_for_improvement: string;
    comments: string;
    recommendation: "STRONG_HIRE" | "HIRE" | "HOLD" | "NO_HIRE";
    created_at: string;
  }[];
}

export interface Offer {
  id: string;
  application: string;
  candidate_name: string;
  candidate_email: string;
  job_title: string;
  company_name: string;
  approved_by_name: string;
  salary_amount: string;
  currency: string;
  employment_type: string;
  joining_date: string;
  expiry_date: string;
  terms_and_conditions: string;
  status:
    | "DRAFT"
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "SENT"
    | "ACCEPTED"
    | "REJECTED"
    | "EXPIRED"
    | "WITHDRAWN";
  joining_status: "PENDING" | "JOINED" | "NO_SHOW";
  has_document: boolean;
  sent_at: string | null;
  responded_at: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  related_model: string;
  related_id: string;
  is_read: boolean;
  created_at: string;
}

export interface AnalyticsDashboard {
  kpis: {
    total_jobs: number;
    active_jobs: number;
    draft_jobs: number;
    closed_jobs: number;
    total_candidates: number;
    total_applications: number;
    new_applications: number;
    shortlisted_candidates: number;
    interviews_scheduled: number;
    offers_sent: number;
    candidates_hired: number;
    rejected_applications: number;
  };
  rates: {
    shortlisting_ratio: number;
    interview_conversion_rate: number;
    offer_acceptance_rate: number;
    hiring_success_rate: number;
    average_time_to_hire_days: number;
    average_time_to_fill_days: number;
  };
  charts: {
    applications_over_time: { date: string; count: number }[];
    recruitment_funnel: { stage: string; count: number }[];
    job_wise_applications: { job_title: string; applications: number; hired: number }[];
    department_wise_hiring: { department: string; applications: number; hired: number }[];
    source_wise_candidates: { source: string; count: number }[];
    interview_outcomes: { recommendation: string; count: number }[];
    monthly_hiring_trends: { month: string; hired: number }[];
    job_status_distribution: { status: string; count: number }[];
    recruiter_performance: { recruiter: string; applications: number; shortlisted: number; hired: number }[];
  };
  widgets: {
    recent_applications: { id: string; candidate_name: string; job_title: string; status: string; applied_at: string }[];
    upcoming_interviews: { id: string; candidate_name: string; job_title: string; interview_type: string; scheduled_start: string; status: string }[];
    top_matching_candidates: { id: string; candidate_id: string; candidate_name: string; job_id: string; job_title: string; overall_score: number }[];
    jobs_requiring_attention: { id: string; title: string; applications_count: number; application_deadline: string | null }[];
    pending_recruiter_actions: {
      unreviewed_applications: number;
      offers_pending_approval: number;
      interviews_missing_feedback: number;
    };
  };
  platform_summary?: {
    total_companies: number;
    active_companies: number;
  } | null;
}

export interface AuditLogItem {
  id: string;
  user_email: string;
  company_id: string | null;
  action: string;
  module: string;
  record_id: string;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  correlation_id: string;
  ip_address: string | null;
  created_at: string;
}
