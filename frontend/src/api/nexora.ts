import { apiClient } from "./client";
import type { Company, Job, PaginatedResponse } from "../types";

export const nexoraApi = {
  // Member Registration & Onboarding
  registerMember: (payload: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    role_code: string;
    consent_data_processing: boolean;
  }) => apiClient.post("/auth/register/member/", payload),
  completeOnboarding: (payload: Record<string, unknown>) =>
    apiClient.post("/auth/onboarding/", payload),

  // Profiles & Career Passport
  careerReadiness: () =>
    apiClient.get<{
      overall_score: number;
      disclaimer: string;
      factors: { name: string; weight: number; score: number }[];
      suggestions: string[];
    }>("/profiles/readiness/"),
  profilePrivacy: () => apiClient.get("/profiles/privacy/"),
  updateProfilePrivacy: (payload: Record<string, unknown>) =>
    apiClient.patch("/profiles/privacy/", payload),
  profileViews: () => apiClient.get("/profiles/views/"),
  memberPassport: (userId: string) => apiClient.get(`/profiles/u/${userId}/`),
  memberPhotoBlob: (userId: string) =>
    apiClient.get<Blob>(`/profiles/u/${userId}/photo/`, { responseType: "blob" }),
  memberCoverBlob: (userId: string) =>
    apiClient.get<Blob>(`/profiles/u/${userId}/cover/`, { responseType: "blob" }),
  updateProfileBranding: (payload: {
    profile_frame?: string;
    profile_tagline?: string;
    open_to_work?: boolean;
    is_fresher?: boolean;
    headline?: string;
  }) => apiClient.patch("/profiles/me/branding/", payload),
  updateMyPassport: (payload: Record<string, unknown>) =>
    apiClient.patch("/profiles/me/passport/", payload),
  addPassportExperience: (payload: Record<string, unknown>) =>
    apiClient.post("/profiles/me/experiences/", payload),
  updatePassportExperience: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/profiles/me/experiences/${id}/`, payload),
  deletePassportExperience: (id: string) =>
    apiClient.delete(`/profiles/me/experiences/${id}/`),
  addPassportProject: (payload: Record<string, unknown>) =>
    apiClient.post("/profiles/me/projects/", payload),
  updatePassportProject: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/profiles/me/projects/${id}/`, payload),
  deletePassportProject: (id: string) =>
    apiClient.delete(`/profiles/me/projects/${id}/`),
  addPassportEducation: (payload: Record<string, unknown>) =>
    apiClient.post("/profiles/me/educations/", payload),
  updatePassportEducation: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/profiles/me/educations/${id}/`, payload),
  deletePassportEducation: (id: string) =>
    apiClient.delete(`/profiles/me/educations/${id}/`),
  addPassportCertification: (payload: Record<string, unknown>) =>
    apiClient.post("/profiles/me/certifications/", payload),
  updatePassportCertification: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/profiles/me/certifications/${id}/`, payload),
  deletePassportCertification: (id: string) =>
    apiClient.delete(`/profiles/me/certifications/${id}/`),
  uploadPassportPhoto: (file: File) => {
    const fd = new FormData();
    fd.append("photo", file);
    return apiClient.post<{ has_photo: boolean }>("/profiles/me/photo/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  uploadPassportCover: (file: File) => {
    const fd = new FormData();
    fd.append("cover", file);
    return apiClient.post<{ has_cover: boolean }>("/profiles/me/cover/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  // Networking
  connections: () => apiClient.get<PaginatedResponse<any>>("/networking/connections/"),
  sendConnection: (receiver: string, message = "") =>
    apiClient.post("/networking/connections/", { receiver, message }),
  acceptConnection: (id: string) => apiClient.post(`/networking/connections/${id}/accept/`),
  rejectConnection: (id: string) => apiClient.post(`/networking/connections/${id}/reject/`),
  suggestions: () => apiClient.get<any[]>("/networking/suggestions/"),
  followUser: (following_user: string) => apiClient.post("/networking/follows/", { following_user }),
  followCompany: (following_company: string) =>
    apiClient.post("/networking/follows/", { following_company }),
  endorseSkill: (skill_id: string, note = "") =>
    apiClient.post("/networking/endorsements/", { skill_id, note }),

  // Social Feed
  feed: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<any>>("/social/posts/feed/", { params }),
  createPost: (payload: Record<string, unknown>) => apiClient.post("/social/posts/", payload),
  uploadPostMedia: (postId: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiClient.post(`/social/posts/${postId}/upload_media/`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  fetchMediaBlob: (url: string) => apiClient.get<Blob>(url, { responseType: "blob" }),
  repostPost: (id: string, content?: string) =>
    apiClient.post(`/social/posts/${id}/repost/`, content ? { content } : {}),
  bookmarkedPosts: () => apiClient.get<any[]>("/social/posts/bookmarks/"),
  deletePost: (id: string) => apiClient.delete(`/social/posts/${id}/`),
  reactPost: (id: string, kind: string) => apiClient.post(`/social/posts/${id}/react/`, { kind }),
  comments: (id: string) => apiClient.get(`/social/posts/${id}/comments/`),
  addComment: (id: string, content: string, parent?: string) =>
    apiClient.post(`/social/posts/${id}/comments/`, { content, ...(parent ? { parent } : {}) }),
  bookmarkPost: (id: string) => apiClient.post(`/social/posts/${id}/bookmark/`),
  votePoll: (id: string, option_id: string) =>
    apiClient.post(`/social/posts/${id}/vote-poll/`, { option_id }),
  trendingHashtags: () => apiClient.get<{ name: string; count: number }[]>("/social/posts/trending_hashtags/"),

  // Communities & Events
  groups: () => apiClient.get<PaginatedResponse<any>>("/communities/groups/"),
  createGroup: (payload: { name: string; description: string; category: string }) =>
    apiClient.post("/communities/groups/", payload),
  joinGroup: (id: string) => apiClient.post(`/communities/groups/${id}/join/`),
  leaveGroup: (id: string) => apiClient.post(`/communities/groups/${id}/leave/`),
  groupPosts: (id: string) => apiClient.get(`/communities/groups/${id}/posts/`),
  createGroupPost: (id: string, payload: { title: string; content: string }) =>
    apiClient.post(`/communities/groups/${id}/posts/`, payload),
  events: () => apiClient.get<PaginatedResponse<any>>("/communities/events/"),
  createEvent: (payload: Record<string, unknown>) => apiClient.post("/communities/events/", payload),
  deleteEvent: (id: string) => apiClient.delete(`/communities/events/${id}/`),
  eventAttendees: (id: string) => apiClient.get<any[]>(`/communities/events/${id}/attendees/`),
  registerEvent: (id: string) => apiClient.post(`/communities/events/${id}/register/`),
  unregisterEvent: (id: string) => apiClient.post(`/communities/events/${id}/unregister/`),

  // Messaging
  conversations: () => apiClient.get<PaginatedResponse<any>>("/messaging/conversations/"),
  messagingContacts: (q?: string) =>
    apiClient.get<Array<{ id: string; full_name: string; role_code: string; is_connected: boolean }>>(
      "/messaging/conversations/contacts/",
      { params: q ? { q } : undefined }
    ),
  startConversation: (recipient_id: string) =>
    apiClient.post("/messaging/conversations/", { recipient_id }),
  messages: (convId: string) => apiClient.get<any[]>(`/messaging/conversations/${convId}/messages/`),
  sendMessage: (convId: string, body: string, attachment?: File | null) => {
    if (attachment) {
      const fd = new FormData();
      if (body.trim()) fd.append("body", body.trim());
      fd.append("attachment", attachment);
      return apiClient.post(`/messaging/conversations/${convId}/messages/`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return apiClient.post(`/messaging/conversations/${convId}/messages/`, { body });
  },
  downloadChatAttachment: (convId: string, messageId: string) =>
    apiClient.get<Blob>(`/messaging/conversations/${convId}/attachments/${messageId}/`, {
      responseType: "blob",
    }),
  markConversationRead: (convId: string) =>
    apiClient.post(`/messaging/conversations/${convId}/read/`),

  // Company Discovery & Job Extras
  discoverCompanies: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<Company>>("/companies/discover/", { params }),
  companyReviews: (slug: string) => apiClient.get(`/companies/discover/${slug}/reviews/`),
  submitCompanyReview: (slug: string, payload: Record<string, unknown>) =>
    apiClient.post(`/companies/discover/${slug}/reviews/`, payload),
  companySalaryInsights: (slug: string) =>
    apiClient.get(`/companies/discover/${slug}/salary-insights/`),
  savedJobs: () => apiClient.get<PaginatedResponse<{ id: string; job: string; job_detail: Job }>>("/jobs/saved/"),
  saveJob: (job: string) => apiClient.post("/jobs/saved/", { job }),
  unsaveJob: (savedId: string) => apiClient.delete(`/jobs/saved/${savedId}/`),
  jobAlerts: () => apiClient.get<PaginatedResponse<any>>("/jobs/alerts/"),
  createJobAlert: (payload: Record<string, unknown>) => apiClient.post("/jobs/alerts/", payload),
  referrals: () => apiClient.get<PaginatedResponse<any>>("/jobs/referrals/"),
  createReferral: (payload: Record<string, unknown>) => apiClient.post("/jobs/referrals/", payload),

  // Career AI & Fresher Launchpad & Resume Studio
  aiAssistantHistory: () => apiClient.get<any[]>("/career-ai/assistant/"),
  createAiSession: (title?: string) =>
    apiClient.post("/career-ai/assistant/sessions/", title ? { title } : {}),
  renameAiSession: (convId: string, title: string) =>
    apiClient.patch(`/career-ai/assistant/${convId}/`, { title }),
  deleteAiSession: (convId: string) =>
    apiClient.delete(`/career-ai/assistant/${convId}/`),
  askAiAssistant: (message: string, conversation_id?: string) =>
    apiClient.post("/career-ai/assistant/", { message, ...(conversation_id ? { conversation_id } : {}) }),
  skillGaps: () => apiClient.get<any[]>("/career-ai/skill-gap/"),
  runSkillGap: (payload: { target_role?: string; target_job?: string }) =>
    apiClient.post("/career-ai/skill-gap/", payload),
  deleteSkillGap: (id: string) => apiClient.delete(`/career-ai/skill-gap/${id}/`),
  roadmaps: () => apiClient.get<PaginatedResponse<any>>("/career-ai/roadmaps/"),
  createRoadmap: (payload: { career_goal: string; current_level?: string }) =>
    apiClient.post("/career-ai/roadmaps/", payload),
  deleteRoadmap: (id: string) => apiClient.delete(`/career-ai/roadmaps/${id}/`),
  toggleMilestone: (roadmapId: string, milestoneId: string) =>
    apiClient.post(`/career-ai/roadmaps/${roadmapId}/milestones/${milestoneId}/toggle/`),
  mockInterviews: () => apiClient.get<PaginatedResponse<any>>("/career-ai/mock-interviews/"),
  startMockInterview: (payload: { target_role: string; interview_type: string }) =>
    apiClient.post("/career-ai/mock-interviews/", payload),
  deleteMockInterview: (id: string) => apiClient.delete(`/career-ai/mock-interviews/${id}/`),
  answerMockQuestion: (mockId: string, questionId: string, answer: string) =>
    apiClient.post(`/career-ai/mock-interviews/${mockId}/questions/${questionId}/answer/`, { answer }),
  challenges: () => apiClient.get<PaginatedResponse<any>>("/career-ai/challenges/"),
  submitChallenge: (challengeId: string, payload: { github_url: string; live_demo_url?: string; notes?: string }) =>
    apiClient.post(`/career-ai/challenges/${challengeId}/submit/`, payload),
  myChallengeSubmissions: () => apiClient.get<any[]>("/career-ai/challenges/my-submissions/"),
  brainGamesStats: (game_type?: string) =>
    apiClient.get<{
      total_solved: number;
      total_attempts: number;
      total_score: number;
      best_score: number;
      average_score: number;
      my_rank: number | null;
      streak: {
        current_streak: number;
        longest_streak: number;
        total_days_played: number;
        played_today: boolean;
        streak_at_risk: boolean;
        missed_day: boolean;
        days_since_last_play: number | null;
        last_played_date: string | null;
        weekly_activity: {
          date: string;
          day_label: string;
          is_today: boolean;
          played: boolean;
          attempts: number;
          points: number;
        }[];
      };
      solved_puzzle_ids: string[];
      recent_attempts: any[];
      leaderboard: {
        rank: number;
        user_id: string;
        full_name: string;
        role_code: string;
        total_score: number;
        puzzles_solved: number;
        best_score: number;
        games_played: number;
        current_streak: number;
        longest_streak: number;
        is_me: boolean;
      }[];
    }>("/career-ai/brain-games/", { params: game_type ? { game_type } : undefined }),
  recordBrainGameAttempt: (payload: {
    game_type:
      | "PINPOINT"
      | "LOGIC_GRID"
      | "ALGO_SEQUENCE"
      | "MEMORY_MATRIX"
      | "CODE_BREAKER"
      | "SPEED_BLITZ";
    puzzle_id: string;
    puzzle_title: string;
    solved: boolean;
    score: number;
    attempts_used: number;
    time_seconds: number;
  }) => apiClient.post("/career-ai/brain-games/", payload),
  resumeAnalysis: (resumeId: string, jobId?: string, targetRole?: string) =>
    apiClient.get(`/resumes/${resumeId}/analysis/`, {
      params: {
        ...(jobId ? { job_id: jobId } : {}),
        ...(targetRole ? { target_role: targetRole } : {}),
      },
    }),
  resumeStudioList: () => apiClient.get<PaginatedResponse<any>>("/resumes/studio/"),
  createResumeStudio: (payload: Record<string, unknown>) => apiClient.post("/resumes/studio/", payload),
  updateResumeStudio: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/resumes/studio/${id}/`, payload),
  deleteResumeStudio: (id: string) => apiClient.delete(`/resumes/studio/${id}/`),
  exportResumeStudioPdf: (id: string) =>
    apiClient.get(`/resumes/studio/${id}/export-pdf/`, { responseType: "blob" }),

  // Talent Pools & Moderation
  talentPools: () => apiClient.get<PaginatedResponse<any>>("/candidates/talent-pools/"),
  createTalentPool: (payload: { name: string; description?: string }) =>
    apiClient.post("/candidates/talent-pools/", payload),
  reports: () => apiClient.get<PaginatedResponse<any>>("/moderation/reports/"),
  fileReport: (payload: { target_type: string; target_id: string; reason: string; details?: string }) =>
    apiClient.post("/moderation/reports/", payload),
  moderateReport: (id: string, payload: { action_type: string; notes?: string }) =>
    apiClient.post(`/moderation/reports/${id}/act/`, payload),

  // NEXORA SmartMatch Two-Way Engine
  smartMatchJobs: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<any>>("/smartmatch/jobs/", { params }),
  smartMatchJobDetail: (id: string) => apiClient.get<any>(`/smartmatch/jobs/${id}/`),
  smartMatchJobAction: (id: string, action: "save" | "unsave" | "dismiss") =>
    apiClient.post<any>(`/smartmatch/jobs/${id}/${action}/`),
  smartMatchRefreshCandidate: () => apiClient.post("/smartmatch/jobs/refresh/"),
  smartMatchCompanies: () => apiClient.get<any[]>("/smartmatch/companies/"),
  smartMatchSkillGaps: () =>
    apiClient.get<{
      missing_skills: { skill: string; jobs_requiring: number }[];
      strongest_matching_skills: { skill: string; jobs_matched: number }[];
    }>("/smartmatch/skill-gaps/"),
  smartMatchHistory: () => apiClient.get<PaginatedResponse<any>>("/smartmatch/history/"),
  smartMatchPreferences: () => apiClient.get<any>("/smartmatch/preferences/"),
  updateSmartMatchPreferences: (payload: Record<string, unknown>) =>
    apiClient.put<any>("/smartmatch/preferences/", payload),
  smartMatchAlerts: () => apiClient.get<PaginatedResponse<any>>("/smartmatch/alerts/"),
  createSmartMatchAlert: (payload: Record<string, unknown>) =>
    apiClient.post<any>("/smartmatch/alerts/", payload),
  updateSmartMatchAlert: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch<any>(`/smartmatch/alerts/${id}/`, payload),
  deleteSmartMatchAlert: (id: string) => apiClient.delete(`/smartmatch/alerts/${id}/`),
  pauseSmartMatchAlert: (id: string) => apiClient.post<any>(`/smartmatch/alerts/${id}/pause/`),
  resumeSmartMatchAlert: (id: string) => apiClient.post<any>(`/smartmatch/alerts/${id}/resume/`),

  recruiterSmartMatchCandidates: (params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<any>>("/recruiter/smartmatch/candidates/", { params }),
  recruiterSmartMatchJobCandidates: (jobId: string, params?: Record<string, string>) =>
    apiClient.get<PaginatedResponse<any>>(`/recruiter/smartmatch/jobs/${jobId}/candidates/`, { params }),
  recruiterSmartMatchRefreshJob: (jobId: string) =>
    apiClient.post(`/recruiter/smartmatch/jobs/${jobId}/refresh/`),
  recruiterSmartMatchCandidateDetail: (id: string) =>
    apiClient.get<any>(`/recruiter/smartmatch/candidates/${id}/`),
  recruiterSmartMatchAction: (
    id: string,
    action: "shortlist" | "add-to-pool" | "note" | "invite" | "move-to-pipeline",
    payload?: Record<string, unknown>,
  ) => apiClient.post<any>(`/recruiter/smartmatch/candidates/${id}/${action}/`, payload ?? {}),
};
