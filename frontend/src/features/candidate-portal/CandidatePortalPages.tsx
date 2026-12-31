import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  Shield,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  applicationsApi,
  authApi,
  candidatesApi,
  interviewsApi,
  jobsApi,
  matchingApi,
  notificationsApi,
  offersApi,
  resumesApi,
} from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { SharedUpdatesDashboardWidget } from "../../components/social/LinkedInSocial";
import { ResumeAtsCheckerCard } from "../../components/resumes/ResumeAtsCheckerCard";
import { CompleteProfileBuilder } from "./ProfileBuilderSection";
import { Card, ConfirmDialog, EmptyState, SkeletonBlock, StatusBadge } from "../../components/ui";
import { StatCard } from "../../components/ui/LuxuryCards";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export const CandidateDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { data: profile, isLoading: pLoading } = useQuery({
    queryKey: ["candidate-me"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
  });
  const { data: resumes } = useQuery({
    queryKey: ["candidate-resumes"],
    queryFn: () => resumesApi.list().then((r) => r.data.results),
  });
  const { data: apps } = useQuery({
    queryKey: ["candidate-apps"],
    queryFn: () => applicationsApi.list().then((r) => r.data.results),
  });
  const { data: interviews } = useQuery({
    queryKey: ["candidate-interviews"],
    queryFn: () => interviewsApi.list().then((r) => r.data.results),
  });
  const { data: recommended } = useQuery({
    queryKey: ["candidate-recommended-jobs"],
    queryFn: () => matchingApi.recommendedJobs().then((r) => r.data),
  });
  const { data: notifs } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list().then((r) => r.data.results),
  });

  if (pLoading) return <SkeletonBlock className="h-64" />;

  const primaryResume = resumes?.find((r) => r.is_primary) || resumes?.[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-indigo-900 to-navy-800 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-300">
            Welcome Back · Career Hub
          </p>
          <h1 className="text-2xl font-bold mt-1">
            Hello, {user?.full_name || profile?.full_name}
          </h1>
          <p className="text-sm text-slate-300 mt-0.5">
            Track applications, AI SmartMatch recommendations, resume parsing, and network updates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/smartmatch"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 text-navy-950 text-xs font-bold hover:brightness-105"
          >
            SmartMatch Jobs
          </Link>
          <Link
            to="/candidate/jobs"
            className="px-4 py-2 rounded-xl bg-white/15 border border-white/20 text-white text-xs font-semibold hover:bg-white/25"
          >
            Browse Open Jobs
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Profile Completion"
          value={`${profile?.profile_completeness ?? 0}%`}
          subtitle={profile?.is_profile_published ? "Public Career Passport" : "Draft Mode"}
          icon={Sparkles}
          accent="gold"
        />
        <StatCard
          title="Primary Resume"
          value={primaryResume ? primaryResume.parsing_status : "Not Uploaded"}
          subtitle={primaryResume ? primaryResume.original_filename : "Upload PDF or DOCX"}
          icon={FileText}
          accent="teal"
        />
        <StatCard
          title="Applied Jobs"
          value={apps?.length ?? 0}
          subtitle="Active recruitment journeys"
          icon={Briefcase}
          accent="indigo"
        />
        <StatCard
          title="Upcoming Interviews"
          value={interviews?.length ?? 0}
          subtitle="Scheduled sessions"
          icon={Calendar}
          accent="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-600" /> AI-Recommended Jobs
            </h2>
            <Link to="/candidate/jobs" className="text-xs font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          {!recommended?.length ? (
            <p className="text-sm text-slate-500">Complete your profile or upload a resume to see personalized matches.</p>
          ) : (
            <div className="space-y-3">
              {recommended.slice(0, 4).map((m) => (
                <div key={m.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/candidate/jobs/${m.job_slug}`}
                      className="text-sm font-semibold text-slate-900 hover:text-brand-600 block truncate"
                    >
                      {m.job_title}
                    </Link>
                    <p className="text-xs text-slate-500">{m.company_name}</p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-bold">
                    {Number(m.overall_score).toFixed(0)}% Match
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Notifications</h2>
          {!notifs?.length ? (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {notifs.slice(0, 5).map((n) => (
                <div key={n.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Shared LinkedIn-Style Feed & Post Composer */}
      <SharedUpdatesDashboardWidget heading="NEXORA Updates & Share a Post (Recruiters & Candidates)" />

      {/* Daily Brain Games & Puzzles Promo */}
      <Card className="p-5 border-amber-200 bg-gradient-to-r from-amber-50/70 to-indigo-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900">Daily Tech Brain Games & Logic Puzzles</h3>
          <p className="text-xs text-slate-600 mt-1">
            Sharpen problem solving with Tech Pinpoint, 4×4 Logic Matrix, and Algo Zip puzzles.
          </p>
        </div>
        <Link
          to="/candidate/games"
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0 text-center"
        >
          Play Brain Games →
        </Link>
      </Card>
    </div>
  );
};

export const CandidateProfilePage: React.FC = () => <CompleteProfileBuilder />;

export const CandidateResumesPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [editingSkills, setEditingSkills] = useState<Record<string, string>>({});
  const [atsResumeId, setAtsResumeId] = useState<string>("");

  const { data: resumes, isLoading } = useQuery({
    queryKey: ["candidate-resumes"],
    queryFn: () => resumesApi.list().then((r) => r.data.results),
  });
  const { data: profile } = useQuery({
    queryKey: ["candidate-me"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => resumesApi.upload(file, true),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["candidate-resumes"] });
      qc.invalidateQueries({ queryKey: ["candidate-me"] });
      setSelectedFile(null);
      if (res.data.duplicate_detected) {
        pushToast("Identical resume already exists; reused existing version.", "info");
      } else {
        pushToast("Resume uploaded and parsed.");
      }
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  const downloadResume = async (id: string, filename: string) => {
    const resp = await resumesApi.downloadBlob(id);
    const url = window.URL.createObjectURL(new Blob([resp.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Resume Management</h1>

      <Card className="p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-2">Upload New Resume (PDF or DOCX)</h2>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <input
            type="file"
            accept=".pdf,.docx"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="text-sm text-slate-600"
          />
          <button
            disabled={!selectedFile || uploadMutation.isPending}
            onClick={() => selectedFile && uploadMutation.mutate(selectedFile)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {uploadMutation.isPending ? "Uploading & Parsing..." : "Upload Resume"}
          </button>
        </div>
      </Card>

      {isLoading ? (
        <SkeletonBlock className="h-48" />
      ) : !resumes?.length ? (
        <EmptyState title="No resumes uploaded" description="Upload a PDF or DOCX resume to unlock AI skill extraction." />
      ) : (
        <div className="space-y-4">
          {resumes.map((res) => (
            <Card key={res.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-brand-600" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      {res.original_filename} (v{res.version_number})
                    </p>
                    <p className="text-xs text-slate-500">
                      {(res.file_size_bytes / 1024).toFixed(1)} KB · Engine: {res.parse_result?.parser_engine || "Pending"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={res.parsing_status} />
                  <button
                    onClick={() => downloadResume(res.id, res.original_filename)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAtsResumeId(res.id);
                      document.getElementById("resume-page-ats-checker")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold hover:bg-teal-100"
                  >
                    ATS Check
                  </button>
                  <button
                    onClick={async () => {
                      await resumesApi.reprocess(res.id);
                      qc.invalidateQueries({ queryKey: ["candidate-resumes"] });
                      pushToast("Reprocessing triggered.");
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reprocess
                  </button>
                </div>
              </div>

              {res.parse_result && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Extracted Name:</span>{" "}
                      <strong>{res.parse_result.extracted_name || "—"}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Email:</span>{" "}
                      <strong>{res.parse_result.extracted_email || "—"}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Inferred Exp:</span>{" "}
                      <strong>{res.parse_result.inferred_experience_years ?? "—"} yrs</strong>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Extracted Skills (correct if needed & save)
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={
                          editingSkills[res.id] ?? res.parse_result.extracted_skills.join(", ")
                        }
                        onChange={(e) =>
                          setEditingSkills((prev) => ({ ...prev, [res.id]: e.target.value }))
                        }
                        className="flex-1 px-3 py-1.5 border rounded-lg bg-white text-xs"
                      />
                      <button
                        onClick={async () => {
                          const raw = editingSkills[res.id] ?? res.parse_result!.extracted_skills.join(", ");
                          await resumesApi.updateParseResult(res.id, {
                            extracted_skills: raw
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          });
                          qc.invalidateQueries({ queryKey: ["candidate-resumes"] });
                          pushToast("Parsed skills verified and saved.");
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
                      >
                        Save Correction
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <div id="resume-page-ats-checker">
        <ResumeAtsCheckerCard
          resumes={resumes}
          defaultRole={profile?.career_goal || ""}
          selectedResumeId={atsResumeId || resumes?.[0]?.id}
          onSelectResumeId={setAtsResumeId}
          title="ATS Resume Check & Category Score Breakdown"
        />
      </div>
    </div>
  );
};

export const ApplyJobPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [coverLetter, setCoverLetter] = useState("");
  const [selectedResume, setSelectedResume] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const { data: job, isLoading } = useQuery({
    queryKey: ["public-job", slug],
    queryFn: () => jobsApi.publicDetail(slug!).then((r) => r.data),
    enabled: !!slug,
  });

  const { data: resumes } = useQuery({
    queryKey: ["candidate-resumes"],
    queryFn: () => resumesApi.list().then((r) => r.data.results),
  });

  const applyMutation = useMutation({
    mutationFn: () =>
      applicationsApi.submit({
        job: job!.id,
        resume: selectedResume || resumes?.[0]?.id || null,
        cover_letter: coverLetter,
        answers: Object.entries(answers).map(([question, answer_text]) => ({
          question,
          answer_text,
        })),
      }),
    onSuccess: () => {
      pushToast("Application submitted successfully!");
      navigate("/candidate/applications");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  if (isLoading) return <SkeletonBlock className="h-72" />;
  if (!job) return <EmptyState title="Job unavailable" description="This job is no longer open." />;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Apply for {job.title}</h1>
      <Card className="p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Select Resume</label>
          <select
            value={selectedResume || resumes?.[0]?.id || ""}
            onChange={(e) => setSelectedResume(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            {!resumes?.length && <option value="">Apply with profile only (no resume uploaded)</option>}
            {resumes?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.original_filename} (v{r.version_number}) — {r.parsing_status}
              </option>
            ))}
          </select>
        </div>

        {job.questions.map((q) => (
          <div key={q.id}>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {q.question_text} {q.is_required && <span className="text-rose-600">*</span>}
            </label>
            {q.question_type === "YES_NO" ? (
              <select
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="">Select...</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            ) : (
              <input
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            )}
          </div>
        ))}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Cover Letter (optional)</label>
          <textarea
            rows={4}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Share why you're a strong fit for this role..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <button
          onClick={() => applyMutation.mutate()}
          disabled={applyMutation.isPending}
          className="px-5 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
        >
          {applyMutation.isPending ? "Submitting..." : "Submit Application"}
        </button>
      </Card>
    </div>
  );
};

export const CandidateApplicationsPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  const { data: apps, isLoading } = useQuery({
    queryKey: ["candidate-apps"],
    queryFn: () => applicationsApi.list().then((r) => r.data.results),
  });

  const { data: offers } = useQuery({
    queryKey: ["candidate-offers"],
    queryFn: () => offersApi.list().then((r) => r.data.results),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Applications & Offers</h1>

      {offers && offers.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Employment Offers</h2>
          {offers.map((offer) => (
            <Card key={offer.id} className="p-5 border-teal-200 bg-teal-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900">
                    {offer.job_title} at {offer.company_name}
                  </p>
                  <StatusBadge status={offer.status} />
                </div>
                <p className="text-sm text-slate-700 mt-1">
                  Offer: {offer.currency} {Number(offer.salary_amount).toLocaleString()} · Joining:{" "}
                  {offer.joining_date}
                </p>
              </div>
              {offer.status === "SENT" && (
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await offersApi.action(offer.id, "accept");
                      qc.invalidateQueries({ queryKey: ["candidate-offers"] });
                      qc.invalidateQueries({ queryKey: ["candidate-apps"] });
                      pushToast("Offer accepted! Congratulations!");
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Accept Offer
                  </button>
                  <button
                    onClick={async () => {
                      await offersApi.action(offer.id, "reject");
                      qc.invalidateQueries({ queryKey: ["candidate-offers"] });
                      pushToast("Offer declined.", "info");
                    }}
                    className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold"
                  >
                    Decline
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {isLoading ? (
        <SkeletonBlock className="h-48" />
      ) : !apps?.length ? (
        <EmptyState
          title="No applications yet"
          description="Browse published jobs and submit your first application."
          action={
            <Link to="/candidate/jobs" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold">
              Browse Jobs
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <Card key={app.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    to={`/candidate/applications/${app.id}`}
                    className="text-base font-semibold text-slate-900 hover:text-brand-600"
                  >
                    {app.job_title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {app.company_name} · Applied {new Date(app.applied_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                  {!["HIRED", "REJECTED", "WITHDRAWN"].includes(app.status) && (
                    <button
                      onClick={() => setWithdrawId(app.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                {app.status_history.slice(-3).map((h) => (
                  <span key={h.id} className="px-2 py-1 rounded bg-slate-100">
                    {h.to_status.replace(/_/g, " ")} ({new Date(h.created_at).toLocaleDateString()})
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!withdrawId}
        title="Withdraw Application?"
        message="Withdrawing cancels your active consideration for this vacancy."
        confirmLabel="Withdraw Application"
        danger
        onCancel={() => setWithdrawId(null)}
        onConfirm={async () => {
          if (!withdrawId) return;
          await applicationsApi.withdraw(withdrawId);
          setWithdrawId(null);
          qc.invalidateQueries({ queryKey: ["candidate-apps"] });
          pushToast("Application withdrawn.", "info");
        }}
      />
    </div>
  );
};

export const CandidateApplicationDetailPage: React.FC = () => {
  const { id } = useParams();
  const { data: app, isLoading } = useQuery({
    queryKey: ["application", id],
    queryFn: () => applicationsApi.detail(id!).then((r) => r.data),
    enabled: !!id,
  });
  if (isLoading) return <SkeletonBlock className="h-64" />;
  if (!app) return <EmptyState title="Application not found" description="Unable to load application." />;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{app.job_title}</h1>
          <p className="text-sm text-slate-500">{app.company_name}</p>
        </div>
        <StatusBadge status={app.status} />
      </div>
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Application Timeline</h2>
        <div className="space-y-3">
          {app.status_history.map((h) => (
            <div key={h.id} className="flex items-start gap-3 text-sm">
              <CheckCircle2 className="h-4 w-4 text-brand-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-slate-900">{h.to_status.replace(/_/g, " ")}</p>
                <p className="text-xs text-slate-500">
                  {h.comment} · {new Date(h.created_at).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const CandidateInterviewsPage: React.FC = () => {
  const { data: interviews, isLoading } = useQuery({
    queryKey: ["candidate-interviews"],
    queryFn: () => interviewsApi.list().then((r) => r.data.results),
  });

  if (isLoading) return <SkeletonBlock className="h-48" />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Interview Schedule</h1>
      {!interviews?.length ? (
        <EmptyState title="No interviews scheduled" description="Scheduled interviews will appear here with links and timings." />
      ) : (
        <div className="grid gap-4">
          {interviews.map((iv) => (
            <Card key={iv.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-brand-600" />
                  <p className="font-semibold text-slate-900">
                    {iv.job_title} — {iv.interview_type} Interview
                  </p>
                  <StatusBadge status={iv.status} />
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  {new Date(iv.scheduled_start).toLocaleString()} ({iv.timezone_name}) · {iv.mode}
                </p>
                {iv.meeting_link && (
                  <a
                    href={iv.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-brand-600 hover:underline mt-1 inline-block"
                  >
                    Join Meeting Link →
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const CandidatePrivacyPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [deleteReason, setDeleteReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: consents } = useQuery({
    queryKey: ["candidate-consents"],
    queryFn: () => candidatesApi.consents().then((r) => r.data),
  });

  const handleExport = async () => {
    const resp = await authApi.dataExport();
    const blob = new Blob([JSON.stringify(resp.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smartats-personal-data.json";
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Personal data exported.");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
        <Shield className="h-6 w-6 text-brand-600" /> Privacy & Consent Controls
      </h1>

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Consent Preferences</h2>
        {["DATA_PROCESSING", "TALENT_POOL", "JOB_ALERTS", "RECRUITER_CONTACT"].map((ctype) => {
          const rec = consents?.find((c) => c.consent_type === ctype);
          const granted = rec?.granted ?? false;
          return (
            <label key={ctype} className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
              <span className="text-sm font-medium text-slate-800">{ctype.replace(/_/g, " ")}</span>
              <input
                type="checkbox"
                checked={granted}
                onChange={async (e) => {
                  await candidatesApi.updateConsent(ctype, e.target.checked);
                  qc.invalidateQueries({ queryKey: ["candidate-consents"] });
                  pushToast("Consent preference updated.");
                }}
                className="h-4 w-4 rounded text-brand-600"
              />
            </label>
          );
        })}
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Personal Data Export & Account Deletion</h2>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium hover:bg-slate-50"
        >
          <Download className="h-4 w-4" /> Download My Personal Data (JSON)
        </button>

        <div className="pt-4 border-t border-slate-200 space-y-2">
          <p className="text-sm text-slate-600">Request permanent anonymization and account deletion:</p>
          <input
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Optional reason for deletion"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
          >
            Request Account Deletion
          </button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Confirm Account Deletion Request?"
        message="Your account will be scheduled for anonymization according to the platform retention policy."
        confirmLabel="Submit Deletion Request"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await authApi.deleteRequest(deleteReason);
          setConfirmDelete(false);
          pushToast("Deletion request submitted.", "info");
        }}
      />
    </div>
  );
};
