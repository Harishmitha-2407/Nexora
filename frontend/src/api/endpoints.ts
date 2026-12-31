import { apiClient } from "./client";
import type {
  AnalyticsDashboard,
  Application,
  AuditLogItem,
  CandidateJobMatch,
  CandidateProfile,
  Company,
  CompanyMember,
  CompanySettings,
  Department,
  Interview,
  Job,
  NotificationItem,
  Offer,
  PaginatedResponse,
  Resume,
  Team,
  User,
} from "../types";

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    apiClient.post<{ access: string; refresh: string; user: User }>("/auth/login/", payload),
  registerCandidate: (payload: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    consent_data_processing: boolean;
  }) => apiClient.post("/auth/register/candidate/", payload),
  registerCompany: (payload: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    company_name: string;
    industry?: string;
    company_size?: string;
    location?: string;
    website?: string;
  }) => apiClient.post("/auth/register/company/", payload),
  logout: (refresh: string) => apiClient.post("/auth/logout/", { refresh }),
  verifyEmail: (token: string) => apiClient.post("/auth/verify-email/", { token }),
  forgotPassword: (email: string) => apiClient.post("/auth/forgot-password/", { email }),
  resetPassword: (payload: { token: string; new_password: string }) =>
    apiClient.post("/auth/reset-password/", payload),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiClient.post("/auth/change-password/", payload),
  me: () => apiClient.get<User>("/auth/me/"),
  updateMe: (payload: Partial<User>) => apiClient.patch<User>("/auth/me/", payload),
  dataExport: () => apiClient.get("/auth/me/data-export/"),
  deleteRequest: (reason: string) => apiClient.post("/auth/me/delete-request/", { reason }),
  adminUsers: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<User>>("/auth/admin/users/", { params }),
  toggleUserActive: (id: string) => apiClient.post(`/auth/admin/users/${id}/toggle_active/`),
};

export const companiesApi = {
  current: () => apiClient.get<Company>("/companies/current/"),
  updateCurrent: (payload: Partial<Company>) => apiClient.patch<Company>("/companies/current/", payload),
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append("logo", file);
    return apiClient.post("/companies/current/logo/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  settings: () => apiClient.get<CompanySettings>("/companies/current/settings/"),
  updateSettings: (payload: Partial<CompanySettings>) =>
    apiClient.patch<CompanySettings>("/companies/current/settings/", payload),
  departments: () => apiClient.get<PaginatedResponse<Department>>("/companies/departments/"),
  createDepartment: (payload: { name: string; description?: string }) =>
    apiClient.post<Department>("/companies/departments/", payload),
  teams: () => apiClient.get<PaginatedResponse<Team>>("/companies/teams/"),
  createTeam: (payload: { name: string; department?: string | null; description?: string }) =>
    apiClient.post<Team>("/companies/teams/", payload),
  members: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<CompanyMember>>("/companies/members/", { params }),
  inviteMember: (payload: {
    email: string;
    full_name: string;
    password: string;
    role_code: string;
    department?: string | null;
    team?: string | null;
    job_title?: string;
  }) => apiClient.post<CompanyMember>("/companies/members/", payload),
  updateMember: (id: string, payload: Partial<CompanyMember>) =>
    apiClient.patch<CompanyMember>(`/companies/members/${id}/`, payload),
  platformCompanies: () => apiClient.get<PaginatedResponse<Company>>("/companies/platform/"),
  toggleCompanyActive: (id: string) => apiClient.post(`/companies/platform/${id}/toggle_active/`),
};

export const jobsApi = {
  publicList: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Job>>("/jobs/public/", { params }),
  publicDetail: (slug: string) => apiClient.get<Job>(`/jobs/public/${slug}/`),
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Job>>("/jobs/", { params }),
  detail: (id: string) => apiClient.get<Job>(`/jobs/${id}/`),
  create: (payload: Record<string, unknown>) => apiClient.post<Job>("/jobs/", payload),
  update: (id: string, payload: Record<string, unknown>) => apiClient.patch<Job>(`/jobs/${id}/`, payload),
  action: (id: string, act: "publish" | "pause" | "close" | "reopen" | "archive" | "duplicate") =>
    apiClient.post<Job>(`/jobs/${id}/${act}/`),
};

export const candidatesApi = {
  me: () => apiClient.get<CandidateProfile>("/candidates/me/"),
  updateMe: (payload: Record<string, unknown>) =>
    apiClient.patch<CandidateProfile>("/candidates/me/", payload),
  uploadPhoto: (file: File) => {
    const fd = new FormData();
    fd.append("photo", file);
    return apiClient.post("/candidates/me/photo/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  photoBlob: () => apiClient.get<Blob>("/candidates/me/photo/", { responseType: "blob" }),
  uploadCover: (file: File) => {
    const fd = new FormData();
    fd.append("cover", file);
    return apiClient.post("/candidates/me/cover/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  coverBlob: () => apiClient.get<Blob>("/candidates/me/cover/", { responseType: "blob" }),
  summaryPdf: () => apiClient.get<Blob>("/candidates/me/summary-pdf/", { responseType: "blob" }),
  consents: () => apiClient.get<{ id: string; consent_type: string; granted: boolean }[]>("/candidates/me/consent/"),
  updateConsent: (consent_type: string, granted: boolean) =>
    apiClient.post("/candidates/me/consent/", { consent_type, granted }),
  addEducation: (payload: Record<string, unknown>) => apiClient.post("/candidates/me/education/", payload),
  updateEducation: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/candidates/me/education/${id}/`, payload),
  deleteEducation: (id: string) => apiClient.delete(`/candidates/me/education/${id}/`),
  addExperience: (payload: Record<string, unknown>) => apiClient.post("/candidates/me/experience/", payload),
  updateExperience: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/candidates/me/experience/${id}/`, payload),
  deleteExperience: (id: string) => apiClient.delete(`/candidates/me/experience/${id}/`),
  addCertification: (payload: Record<string, unknown>) =>
    apiClient.post("/candidates/me/certifications/", payload),
  deleteCertification: (id: string) => apiClient.delete(`/candidates/me/certifications/${id}/`),
  addProject: (payload: Record<string, unknown>) => apiClient.post("/candidates/me/projects/", payload),
  deleteProject: (id: string) => apiClient.delete(`/candidates/me/projects/${id}/`),
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<CandidateProfile>>("/candidates/", { params }),
  detail: (id: string) => apiClient.get<CandidateProfile>(`/candidates/${id}/`),
  notes: (id: string) => apiClient.get(`/candidates/${id}/notes/`),
  addNote: (id: string, content: string) => apiClient.post(`/candidates/${id}/notes/`, { content }),
  addTag: (id: string, name: string) => apiClient.post(`/candidates/${id}/tags/`, { name }),
  savedSearches: () => apiClient.get<PaginatedResponse<{ id: string; name: string; query_params: Record<string, unknown>; is_semantic: boolean }>>("/candidates/saved-searches/"),
  createSavedSearch: (payload: { name: string; query_params: Record<string, unknown>; is_semantic: boolean }) =>
    apiClient.post("/candidates/saved-searches/", payload),
  deleteSavedSearch: (id: string) => apiClient.delete(`/candidates/saved-searches/${id}/`),
};

export const resumesApi = {
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Resume>>("/resumes/", { params }),
  detail: (id: string) => apiClient.get<Resume>(`/resumes/${id}/`),
  upload: (file: File, isPrimary = true) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("is_primary", String(isPrimary));
    return apiClient.post<{ duplicate_detected: boolean; resume: Resume }>("/resumes/upload/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  updateParseResult: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/resumes/${id}/parse-result/`, payload),
  reprocess: (id: string) => apiClient.post(`/resumes/${id}/reprocess/`),
  downloadBlob: (id: string) =>
    apiClient.get(`/resumes/${id}/download/`, { responseType: "blob" }),
};

export const matchingApi = {
  rankJob: (jobId: string) => apiClient.post<CandidateJobMatch[]>(`/matching/jobs/${jobId}/rank/`),
  jobCandidates: (jobId: string) =>
    apiClient.get<CandidateJobMatch[]>(`/matching/jobs/${jobId}/candidates/`),
  recommendedJobs: () =>
    apiClient.get<CandidateJobMatch[]>("/matching/candidates/me/recommended-jobs/"),
  similarCandidates: (candidateId: string) =>
    apiClient.get(`/matching/candidates/${candidateId}/similar/`),
  semanticSearch: (query: string) =>
    apiClient.post("/matching/search/semantic/", { query }),
  overrideMatch: (matchId: string, payload: { overridden_score: number; override_reason: string }) =>
    apiClient.post<CandidateJobMatch>(`/matching/matches/${matchId}/override/`, payload),
};

export const applicationsApi = {
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Application>>("/applications/", { params }),
  detail: (id: string) => apiClient.get<Application>(`/applications/${id}/`),
  submit: (payload: {
    job: string;
    resume?: string | null;
    cover_letter?: string;
    answers?: { question: string; answer_text: string }[];
  }) => apiClient.post<Application>("/applications/", payload),
  transition: (id: string, payload: { status: string; comment?: string; rejection_reason?: string }) =>
    apiClient.post<Application>(`/applications/${id}/transition/`, payload),
  bulkTransition: (payload: { application_ids: string[]; status: string; comment?: string }) =>
    apiClient.post("/applications/bulk-transition/", payload),
  withdraw: (id: string, comment?: string) =>
    apiClient.post<Application>(`/applications/${id}/withdraw/`, { comment }),
};

export const interviewsApi = {
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Interview>>("/interviews/", { params }),
  detail: (id: string) => apiClient.get<Interview>(`/interviews/${id}/`),
  schedule: (payload: Record<string, unknown>) => apiClient.post<Interview>("/interviews/", payload),
  reschedule: (id: string, payload: Record<string, unknown>) =>
    apiClient.post<Interview>(`/interviews/${id}/reschedule/`, payload),
  cancel: (id: string, reason: string) =>
    apiClient.post<Interview>(`/interviews/${id}/cancel/`, { reason }),
  attendance: (id: string, status: string) =>
    apiClient.post<Interview>(`/interviews/${id}/attendance/`, { status }),
  submitFeedback: (id: string, payload: Record<string, unknown>) =>
    apiClient.post(`/interviews/${id}/feedback/`, payload),
  calendar: () => apiClient.get("/interviews/calendar/"),
};

export const offersApi = {
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Offer>>("/offers/", { params }),
  detail: (id: string) => apiClient.get<Offer>(`/offers/${id}/`),
  create: (payload: Record<string, unknown>) => apiClient.post<Offer>("/offers/", payload),
  action: (id: string, act: "submit-approval" | "approve" | "send" | "accept" | "reject" | "withdraw") =>
    apiClient.post<Offer>(`/offers/${id}/${act}/`, {}),
  downloadPdf: (id: string) => apiClient.get(`/offers/${id}/document/`, { responseType: "blob" }),
};

export const notificationsApi = {
  list: () => apiClient.get<PaginatedResponse<NotificationItem>>("/notifications/"),
  markRead: (id: string) => apiClient.patch(`/notifications/${id}/read/`),
  markAllRead: () => apiClient.post("/notifications/read-all/"),
  preferences: () => apiClient.get<any>("/notifications/preferences/"),
  updatePreferences: (payload: Record<string, unknown>) =>
    apiClient.patch("/notifications/preferences/", payload),
  deliveries: () => apiClient.get<PaginatedResponse<any>>("/notifications/deliveries/"),
  verifyPhone: (payload: { sms_country_code: string; sms_phone_number: string }) =>
    apiClient.post("/notifications/verify-phone/", payload),
  testDispatch: (event_key: string) => apiClient.post("/notifications/test-dispatch/", { event_key }),
};

export const analyticsApi = {
  dashboard: (params?: Record<string, string>) =>
    apiClient.get<AnalyticsDashboard>("/analytics/dashboard/", { params }),
  exportReport: (export_format: "csv" | "xlsx" | "pdf", params?: Record<string, string>) =>
    apiClient.get("/analytics/export/", {
      params: { ...params, export_format },
      responseType: "blob",
    }),
};

export const auditApi = {
  list: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<AuditLogItem>>("/audit/", { params }),
};
