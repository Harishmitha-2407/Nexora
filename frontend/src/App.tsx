import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { AppShell } from "./components/layout/AppShell";
import {
  CandidateRegisterPage,
  CompanyRegisterPage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "./features/auth/AuthPages";
import { PublicJobDetailPage, PublicJobsBoardPage } from "./features/jobs/PublicJobsPages";
import {
  ApplyJobPage,
  CandidateApplicationDetailPage,
  CandidateApplicationsPage,
  CandidateDashboardPage,
  CandidateInterviewsPage,
  CandidatePrivacyPage,
  CandidateProfilePage,
  CandidateResumesPage,
} from "./features/candidate-portal/CandidatePortalPages";
import {
  AdminDashboardPage,
  RecruiterDashboardPage,
  ReportsAnalyticsPage,
} from "./features/dashboard/RecruiterDashboardPages";
import { JobFormPage, RecruiterJobDetailPage, RecruiterJobListPage } from "./features/jobs/RecruiterJobsPages";
import {
  AIMatchingPage,
  CandidateDatabasePage,
  RecruiterCandidateProfilePage,
} from "./features/candidates/RecruiterCandidatesPages";
import {
  ApplicationDetailPage,
  ApplicationListPage,
  HiringPipelineKanbanPage,
} from "./features/applications/ApplicationsPipelinePages";
import { InterviewCalendarPage, InterviewDetailFeedbackPage } from "./features/interviews/InterviewsPages";
import { OffersManagementPage } from "./features/offers/OffersPages";
import {
  AuditLogsPage,
  CompanyProfileTeamPage,
  SettingsPage,
} from "./features/company/CompanyAdminPages";
import { NotificationsPage } from "./features/notifications/NotificationsPage";
import { NetworkPage } from "./features/networking/NetworkPage";
import { DiscoverPage } from "./features/discover/DiscoverPage";
import { MessagingPage } from "./features/messaging/MessagingPage";
import { CareerAIHubPage, FresherLaunchpadPage } from "./features/career-ai/CareerAIPages";
import { CareerPassportPage } from "./features/profile/CareerPassportPage";
import { ModerationPage } from "./features/moderation/ModerationPage";
import { CandidateSmartMatchPage, RecruiterSmartMatchPage } from "./features/smartmatch/SmartMatchPages";
import { LandingPage } from "./features/landing/LandingPage";
import { BrainGamesPage } from "./features/games/BrainGamesPage";
import { useAuth } from "./context/AuthContext";
import { MEMBER_ROLE_CODES, RECRUITER_ROLE_CODES } from "./types";

const RoleDashboardRedirect: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={MEMBER_ROLE_CODES.includes(user.role_code) ? "/candidate/dashboard" : "/app/dashboard"}
      replace
    />
  );
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ALL_AUTHENTICATED_ROLES = [...MEMBER_ROLE_CODES, ...RECRUITER_ROLE_CODES];

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Welcome Showcase & Open Jobs */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/jobs" element={<PublicJobsBoardPage />} />
              <Route path="/jobs/:slug" element={<PublicJobDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register/candidate" element={<CandidateRegisterPage />} />
              <Route path="/register/member" element={<CandidateRegisterPage />} />
              <Route path="/register/company" element={<CompanyRegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />

              {/* Unified NEXORA Ecosystem Routes (All Signed-in Roles) */}
              <Route element={<ProtectedRoute allowedRoles={ALL_AUTHENTICATED_ROLES} />}>
                <Route element={<AppShell />}>
                  <Route path="/feed" element={<RoleDashboardRedirect />} />
                  <Route path="/network" element={<NetworkPage />} />
                  <Route path="/discover" element={<DiscoverPage />} />
                  <Route path="/messages" element={<MessagingPage />} />
                  <Route path="/profile" element={<CareerPassportPage />} />
                  <Route path="/u/:userId" element={<CareerPassportPage />} />
                  <Route path="/career-ai" element={<CareerAIHubPage />} />
                  <Route path="/smartmatch" element={<CandidateSmartMatchPage />} />
                  <Route path="/launchpad" element={<FresherLaunchpadPage />} />
                </Route>
              </Route>

              {/* Talent / Member / Candidate Routes */}
              <Route element={<ProtectedRoute allowedRoles={MEMBER_ROLE_CODES} />}>
                <Route path="/candidate" element={<AppShell />}>
                  <Route index element={<Navigate to="/candidate/dashboard" replace />} />
                  <Route path="dashboard" element={<CandidateDashboardPage />} />
                  <Route path="profile" element={<CandidateProfilePage />} />
                  <Route path="resumes" element={<CandidateResumesPage />} />
                  <Route path="jobs" element={<PublicJobsBoardPage embedded />} />
                  <Route path="jobs/:slug" element={<PublicJobDetailPage embedded />} />
                  <Route path="jobs/:slug/apply" element={<ApplyJobPage />} />
                  <Route path="applications" element={<CandidateApplicationsPage />} />
                  <Route path="applications/:id" element={<CandidateApplicationDetailPage />} />
                  <Route path="interviews" element={<CandidateInterviewsPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="privacy" element={<CandidatePrivacyPage />} />
                  <Route path="games" element={<BrainGamesPage />} />
                </Route>
              </Route>

              {/* Recruiter Studio & Admin Console */}
              <Route element={<ProtectedRoute allowedRoles={RECRUITER_ROLE_CODES} />}>
                <Route path="/app" element={<AppShell />}>
                  <Route index element={<Navigate to="/app/dashboard" replace />} />
                  <Route path="dashboard" element={<RecruiterDashboardPage />} />
                  <Route path="admin" element={<AdminDashboardPage />} />
                  <Route path="moderation" element={<ModerationPage />} />
                  <Route path="jobs" element={<RecruiterJobListPage />} />
                  <Route path="jobs/new" element={<JobFormPage />} />
                  <Route path="jobs/:id" element={<RecruiterJobDetailPage />} />
                  <Route path="jobs/:id/edit" element={<JobFormPage />} />
                  <Route path="candidates" element={<CandidateDatabasePage />} />
                  <Route path="candidates/:id" element={<RecruiterCandidateProfilePage />} />
                  <Route path="matching" element={<AIMatchingPage />} />
                  <Route path="smartmatch" element={<RecruiterSmartMatchPage />} />
                  <Route path="pipeline" element={<HiringPipelineKanbanPage />} />
                  <Route path="applications" element={<ApplicationListPage />} />
                  <Route path="applications/:id" element={<ApplicationDetailPage />} />
                  <Route path="interviews" element={<InterviewCalendarPage />} />
                  <Route path="interviews/:id" element={<InterviewDetailFeedbackPage />} />
                  <Route path="offers" element={<OffersManagementPage />} />
                  <Route path="reports" element={<ReportsAnalyticsPage />} />
                  <Route path="company" element={<CompanyProfileTeamPage />} />
                  <Route path="audit" element={<AuditLogsPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/jobs" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
