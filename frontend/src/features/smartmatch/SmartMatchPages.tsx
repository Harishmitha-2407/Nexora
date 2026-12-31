import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  FolderPlus,
  History,
  Info,
  MapPin,
  MessageSquarePlus,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getApiErrorMessage } from "../../api/client";
import { jobsApi } from "../../api/endpoints";
import { nexoraApi } from "../../api/nexora";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PaginationBar,
  SkeletonBlock,
  StatusBadge,
} from "../../components/ui";
import { useToast } from "../../context/ToastContext";

const AnimatedMatchRing: React.FC<{ score: number; size?: number }> = ({ score, size = 68 }) => {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? "#059669" : clamped >= 50 ? "#4F46E5" : "#D97706";

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={6}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReduced ? { strokeDashoffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute text-xs font-bold text-slate-900">{clamped}%</span>
    </div>
  );
};

const ScoreBreakdownBars: React.FC<{ rec: any }> = ({ rec }) => {
  const metrics = [
    { label: "Required Skills (35%)", value: Number(rec.required_skill_score ?? 0) },
    { label: "Semantic Similarity (25%)", value: Number(rec.semantic_score ?? 0) },
    { label: "Experience Relevance (15%)", value: Number(rec.experience_score ?? 0) },
    { label: "Project Evidence (10%)", value: Number(rec.project_score ?? 0) },
    { label: "Preferred Skills (10%)", value: Number(rec.preferred_skill_score ?? 0) },
    { label: "Location & Work Mode (5%)", value: Number(rec.location_workmode_score ?? 0) },
  ];
  return (
    <div className="space-y-2.5">
      {metrics.map((m) => (
        <div key={m.label}>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>{m.label}</span>
            <span className="font-semibold text-slate-900">{Math.round(m.value)}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-indigo-600"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(0, m.value))}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

// ===================== CANDIDATE SMARTMATCH PAGE =====================

export const CandidateSmartMatchPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<string>("all");
  const [q, setQ] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [ordering, setOrdering] = useState("-match_score");
  const [page, setPage] = useState(1);
  const [selectedRec, setSelectedRec] = useState<any | null>(null);

  // Alert creation form state
  const [alertName, setAlertName] = useState("");
  const [alertKeywords, setAlertKeywords] = useState("");
  const [alertLocation, setAlertLocation] = useState("");
  const [alertFrequency, setAlertFrequency] = useState("INSTANT");
  const [alertThreshold, setAlertThreshold] = useState(60);

  // Preferences local state
  const [prefForm, setPrefForm] = useState({
    preferred_roles: "",
    preferred_skills: "",
    preferred_locations: "",
    preferred_industries: "",
    min_salary: "",
    work_mode: "",
    employment_type: "",
    min_relevance_threshold: 50,
    instant_alerts: true,
    daily_digest: true,
    weekly_digest: false,
    email_notifications: true,
    in_app_notifications: true,
    push_notifications: false,
    alerts_paused: false,
  });

  const isJobFeedTab = ["all", "high_relevance", "projects", "resume", "saved", "applied"].includes(tab);

  const jobsQuery = useQuery({
    queryKey: ["smartmatch-jobs", tab, q, workMode, minScore, ordering, page],
    queryFn: () =>
      nexoraApi
        .smartMatchJobs({
          tab,
          ...(q ? { q } : {}),
          ...(workMode ? { work_mode: workMode } : {}),
          ...(Number(minScore) > 0 ? { min_score: minScore } : {}),
          ordering,
          page: String(page),
        })
        .then((r) => r.data),
    enabled: isJobFeedTab,
  });

  const companiesQuery = useQuery({
    queryKey: ["smartmatch-companies"],
    queryFn: () => nexoraApi.smartMatchCompanies().then((r) => r.data),
    enabled: tab === "companies",
  });

  const skillGapsQuery = useQuery({
    queryKey: ["smartmatch-skill-gaps"],
    queryFn: () => nexoraApi.smartMatchSkillGaps().then((r) => r.data),
    enabled: tab === "skill-gaps",
  });

  const historyQuery = useQuery({
    queryKey: ["smartmatch-history"],
    queryFn: () => nexoraApi.smartMatchHistory().then((r) => r.data),
    enabled: tab === "history",
  });

  const prefsQuery = useQuery({
    queryKey: ["smartmatch-preferences"],
    queryFn: () => nexoraApi.smartMatchPreferences().then((r) => r.data),
    enabled: tab === "alerts",
  });

  const alertsQuery = useQuery({
    queryKey: ["smartmatch-alerts"],
    queryFn: () => nexoraApi.smartMatchAlerts().then((r) => r.data),
    enabled: tab === "alerts",
  });

  useEffect(() => {
    if (prefsQuery.data) {
      const p = prefsQuery.data;
      setPrefForm({
        preferred_roles: (p.preferred_roles || []).join(", "),
        preferred_skills: (p.preferred_skills || []).join(", "),
        preferred_locations: (p.preferred_locations || []).join(", "),
        preferred_industries: (p.preferred_industries || []).join(", "),
        min_salary: p.min_salary ?? "",
        work_mode: p.work_mode || "",
        employment_type: p.employment_type || "",
        min_relevance_threshold: p.min_relevance_threshold ?? 50,
        instant_alerts: Boolean(p.instant_alerts),
        daily_digest: Boolean(p.daily_digest),
        weekly_digest: Boolean(p.weekly_digest),
        email_notifications: Boolean(p.email_notifications),
        in_app_notifications: Boolean(p.in_app_notifications),
        push_notifications: Boolean(p.push_notifications),
        alerts_paused: Boolean(p.alerts_paused),
      });
    }
  }, [prefsQuery.data]);

  const refreshMutation = useMutation({
    mutationFn: () => nexoraApi.smartMatchRefreshCandidate(),
    onSuccess: () => {
      pushToast("SmartMatch recalculation triggered across active jobs.", "success");
      queryClient.invalidateQueries({ queryKey: ["smartmatch-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["smartmatch-history"] });
    },
    onError: () => pushToast("Unable to refresh SmartMatch right now.", "error"),
  });

  const jobActionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "save" | "unsave" | "dismiss" }) =>
      nexoraApi.smartMatchJobAction(id, action),
    onSuccess: (_res, vars) => {
      pushToast(
        vars.action === "save"
          ? "Recommendation saved."
          : vars.action === "unsave"
          ? "Removed from saved."
          : "Recommendation dismissed.",
        "success",
      );
      queryClient.invalidateQueries({ queryKey: ["smartmatch-jobs"] });
    },
    onError: () => pushToast("Failed to update recommendation status.", "error"),
  });

  const savePrefsMutation = useMutation({
    mutationFn: () =>
      nexoraApi.updateSmartMatchPreferences({
        preferred_roles: prefForm.preferred_roles
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferred_skills: prefForm.preferred_skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferred_locations: prefForm.preferred_locations
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferred_industries: prefForm.preferred_industries
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        min_salary: prefForm.min_salary ? Number(prefForm.min_salary) : null,
        work_mode: prefForm.work_mode,
        employment_type: prefForm.employment_type,
        min_relevance_threshold: Number(prefForm.min_relevance_threshold),
        instant_alerts: prefForm.instant_alerts,
        daily_digest: prefForm.daily_digest,
        weekly_digest: prefForm.weekly_digest,
        email_notifications: prefForm.email_notifications,
        in_app_notifications: prefForm.in_app_notifications,
        push_notifications: prefForm.push_notifications,
        alerts_paused: prefForm.alerts_paused,
      }),
    onSuccess: () => {
      pushToast("SmartMatch preferences saved and recommendations refreshed.", "success");
      queryClient.invalidateQueries({ queryKey: ["smartmatch-preferences"] });
      queryClient.invalidateQueries({ queryKey: ["smartmatch-jobs"] });
    },
    onError: () => pushToast("Failed to save SmartMatch preferences.", "error"),
  });

  const createAlertMutation = useMutation({
    mutationFn: () =>
      nexoraApi.createSmartMatchAlert({
        name: alertName || "Custom Smart Alert",
        keywords: alertKeywords.trim(),
        location: alertLocation,
        frequency: alertFrequency,
        min_relevance_threshold: Number(alertThreshold),
        email_enabled: true,
        in_app_enabled: true,
      }),
    onSuccess: () => {
      setAlertName("");
      setAlertKeywords("");
      setAlertLocation("");
      pushToast("Smart Job Alert created.", "success");
      queryClient.invalidateQueries({ queryKey: ["smartmatch-alerts"] });
    },
    onError: () => pushToast("Failed to create job alert.", "error"),
  });

  const toggleAlertMutation = useMutation({
    mutationFn: ({ id, paused }: { id: string; paused: boolean }) =>
      paused ? nexoraApi.resumeSmartMatchAlert(id) : nexoraApi.pauseSmartMatchAlert(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["smartmatch-alerts"] }),
  });

  const deleteAlertMutation = useMutation({
    mutationFn: (id: string) => nexoraApi.deleteSmartMatchAlert(id),
    onSuccess: () => {
      pushToast("Job alert deleted.", "info");
      queryClient.invalidateQueries({ queryKey: ["smartmatch-alerts"] });
    },
  });

  const tabs = [
    { id: "all", label: "Jobs Matching Profile", icon: Sparkles },
    { id: "high_relevance", label: "High Relevance (65%+)", icon: Target },
    { id: "projects", label: "Based on Projects", icon: Compass },
    { id: "resume", label: "Based on Resume", icon: Briefcase },
    { id: "companies", label: "Recommended Companies", icon: Building2 },
    { id: "skill-gaps", label: "Missing Skills", icon: BarChart3 },
    { id: "saved", label: "Saved", icon: Bookmark },
    { id: "applied", label: "Applied", icon: CheckCircle2 },
    { id: "alerts", label: "Smart Alerts & Prefs", icon: Bell },
    { id: "history", label: "History", icon: History },
  ];

  const recommendations = jobsQuery.data?.results ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            NEXORA SmartMatch Two-Way Engine
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Your AI Career & Job Recommendations</h1>
          <p className="text-sm text-slate-500 mt-1">
            Continuously updated from your skills, experience, projects, resume, and preferences. Explainable & unbiased.
          </p>
        </div>
        <button
          onClick={() => refreshMutation.mutate()}
          disabled={refreshMutation.isPending}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-sm transition"
        >
          <RefreshCw className={`h-4 w-4 ${refreshMutation.isPending ? "animate-spin" : ""}`} />
          Recalculate Matches
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Job Recommendation Feeds */}
      {isJobFeedTab && (
        <>
          <Card className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, company, or skill explanation..."
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <select
                value={workMode}
                onChange={(e) => {
                  setWorkMode(e.target.value);
                  setPage(1);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="">All Work Modes</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On-site</option>
              </select>
              <select
                value={minScore}
                onChange={(e) => {
                  setMinScore(e.target.value);
                  setPage(1);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="0">Any Relevance Score</option>
                <option value="50">50%+ Match</option>
                <option value="65">65%+ High Match</option>
                <option value="80">80%+ Top Match</option>
              </select>
              <select
                value={ordering}
                onChange={(e) => setOrdering(e.target.value)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="-match_score">Sort by Relevance</option>
                <option value="latest">Sort by Latest Published</option>
                <option value="salary">Sort by Highest Salary</option>
              </select>
            </div>
          </Card>

          {jobsQuery.isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-56" />
              ))}
            </div>
          ) : jobsQuery.isError ? (
            <ErrorBanner
              message="Could not load SmartMatch job recommendations."
              onRetry={() => jobsQuery.refetch()}
            />
          ) : recommendations.length === 0 ? (
            <EmptyState
              title="No matching jobs found for this filter"
              description="Try lowering your minimum relevance filter, adding skills to your Career Passport, or uploading an updated resume."
              action={
                <Link
                  to="/candidate/profile"
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
                >
                  Update Profile & Skills
                </Link>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <AnimatePresence>
                  {recommendations.map((rec: any, idx: number) => (
                    <motion.div
                      key={rec.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.03 }}
                    >
                      <Card className="p-5 hover:shadow-md hover:border-indigo-200 transition flex flex-col justify-between h-full">
                        <div>
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link
                                  to={`/candidate/jobs/${rec.job_slug}`}
                                  className="text-lg font-bold text-slate-900 hover:text-indigo-600 truncate"
                                >
                                  {rec.job_title}
                                </Link>
                                {rec.has_applied && <StatusBadge status="APPLIED" />}
                              </div>
                              <p className="text-sm font-medium text-indigo-700 mt-0.5">{rec.company_name}</p>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1.5">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {rec.location || "Flexible"}
                                </span>
                                <span>{rec.work_mode}</span>
                                <span>{rec.employment_type?.replace(/_/g, " ")}</span>
                                <span>
                                  {rec.min_experience}-{rec.max_experience} yrs exp
                                </span>
                              </div>
                            </div>
                            <AnimatedMatchRing score={Number(rec.match_score)} />
                          </div>

                          <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 mt-3 border border-slate-100">
                            {rec.explanation_summary}
                          </p>

                          <div className="mt-3 space-y-2">
                            {rec.matching_skills?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 items-center">
                                <span className="text-[11px] font-semibold text-emerald-700">Matched:</span>
                                {rec.matching_skills.slice(0, 6).map((s: string) => (
                                  <span
                                    key={s}
                                    className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                            {rec.missing_skills?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 items-center">
                                <span className="text-[11px] font-semibold text-amber-700">Missing:</span>
                                {rec.missing_skills.slice(0, 5).map((s: string) => (
                                  <span
                                    key={s}
                                    className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setSelectedRec(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                            >
                              <Info className="h-3.5 w-3.5" />
                              Match Explanation
                            </button>
                            <button
                              onClick={() =>
                                jobActionMutation.mutate({
                                  id: rec.id,
                                  action: rec.is_saved ? "unsave" : "save",
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                                rec.is_saved
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              <Bookmark className="h-3.5 w-3.5" />
                              {rec.is_saved ? "Saved" : "Save Job"}
                            </button>
                            <button
                              onClick={() => jobActionMutation.mutate({ id: rec.id, action: "dismiss" })}
                              title="Dismiss recommendation"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <Link
                              to={`/candidate/jobs/${rec.job_slug}`}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50"
                            >
                              View Job
                            </Link>
                            {!rec.has_applied && (
                              <Link
                                to={`/candidate/jobs/${rec.job_slug}/apply`}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
                              >
                                Apply Now
                              </Link>
                            )}
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              <PaginationBar
                count={jobsQuery.data?.count ?? 0}
                page={page}
                onPageChange={setPage}
              />
            </>
          )}
        </>
      )}

      {/* Recommended Companies */}
      {tab === "companies" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {companiesQuery.isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <SkeletonBlock key={i} className="h-36" />)
          ) : (companiesQuery.data ?? []).length === 0 ? (
            <div className="col-span-full">
              <EmptyState
                title="No recommended companies yet"
                description="Once active jobs match your profile, top matching companies will appear here."
              />
            </div>
          ) : (
            (companiesQuery.data ?? []).map((comp: any) => (
              <Card key={comp.company_id} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-slate-900">{comp.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {comp.industry || "Technology"} · {comp.location || "Global"}
                  </p>
                  <p className="text-xs font-medium text-indigo-700 mt-2">
                    {comp.matching_jobs_count} matching open role(s)
                  </p>
                </div>
                <AnimatedMatchRing score={comp.top_match_score} size={60} />
              </Card>
            ))
          )}
        </div>
      )}

      {/* Missing Skills for Target Jobs */}
      {tab === "skill-gaps" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-5">
            <h3 className="font-bold text-slate-900 mb-1">Most In-Demand Missing Skills</h3>
            <p className="text-xs text-slate-500 mb-4">
              Skills appearing most frequently across your active job recommendations that are missing from your profile.
            </p>
            {(skillGapsQuery.data?.missing_skills ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No missing skills detected across top matches!</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillGapsQuery.data?.missing_skills ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="jobs_requiring" name="Jobs Requiring" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="font-bold text-slate-900 mb-1">Your Strongest Matched Skills</h3>
            <p className="text-xs text-slate-500 mb-4">
              Skills from your Career Passport and resume actively driving your SmartMatch scores.
            </p>
            <div className="flex flex-wrap gap-2">
              {(skillGapsQuery.data?.strongest_matching_skills ?? []).map((item) => (
                <div
                  key={item.skill}
                  className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800"
                >
                  {item.skill} · <span className="text-emerald-600">{item.jobs_matched} jobs</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Smart Job Alerts & Preferences */}
      {tab === "alerts" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-indigo-600" />
              <h2 className="font-bold text-slate-900">SmartMatch Preferences & Notification Controls</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Job Titles (comma separated)</label>
                <input
                  value={prefForm.preferred_roles}
                  onChange={(e) => setPrefForm({ ...prefForm, preferred_roles: e.target.value })}
                  placeholder="Backend Engineer, Python Full Stack Developer"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Skills</label>
                <input
                  value={prefForm.preferred_skills}
                  onChange={(e) => setPrefForm({ ...prefForm, preferred_skills: e.target.value })}
                  placeholder="Python, Django, React, PostgreSQL"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Locations</label>
                <input
                  value={prefForm.preferred_locations}
                  onChange={(e) => setPrefForm({ ...prefForm, preferred_locations: e.target.value })}
                  placeholder="Bengaluru, Chennai, Remote"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Minimum Salary</label>
                <input
                  type="number"
                  value={prefForm.min_salary}
                  onChange={(e) => setPrefForm({ ...prefForm, min_salary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Work Mode Preference</label>
                <select
                  value={prefForm.work_mode}
                  onChange={(e) => setPrefForm({ ...prefForm, work_mode: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Any Mode</option>
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ONSITE">On-site</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Minimum Alert Threshold ({prefForm.min_relevance_threshold}%)
                </label>
                <input
                  type="range"
                  min={20}
                  max={95}
                  value={prefForm.min_relevance_threshold}
                  onChange={(e) =>
                    setPrefForm({ ...prefForm, min_relevance_threshold: Number(e.target.value) })
                  }
                  className="w-full mt-2 accent-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              {[
                ["instant_alerts", "Instant Job Alerts"],
                ["daily_digest", "Daily Match Digest"],
                ["weekly_digest", "Weekly Match Digest"],
                ["in_app_notifications", "In-App Notifications"],
                ["email_notifications", "Email Notifications"],
                ["push_notifications", "Browser Push Alerts"],
                ["alerts_paused", "Pause All Alerts (Unsubscribe)"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((prefForm as any)[key])}
                    onChange={(e) => setPrefForm({ ...prefForm, [key]: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  {label}
                </label>
              ))}
            </div>

            <button
              onClick={() => savePrefsMutation.mutate()}
              disabled={savePrefsMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              {savePrefsMutation.isPending ? "Saving..." : "Save Preferences & Update Matches"}
            </button>
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600" />
              <h2 className="font-bold text-slate-900">Saved Job Alerts</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                value={alertName}
                onChange={(e) => setAlertName(e.target.value)}
                placeholder="Alert Name (e.g. Django Remote)"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                value={alertKeywords}
                onChange={(e) => setAlertKeywords(e.target.value)}
                placeholder="Skills (Python, React)"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
              />
              <input
                value={alertLocation}
                onChange={(e) => setAlertLocation(e.target.value)}
                placeholder="Location (optional)"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
              />
              <div className="flex gap-2">
                <select
                  value={alertFrequency}
                  onChange={(e) => setAlertFrequency(e.target.value)}
                  className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="INSTANT">Instant</option>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(Number(e.target.value))}
                  className="w-20 px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  title="Min relevance %"
                />
              </div>
              <button
                onClick={() => createAlertMutation.mutate()}
                disabled={createAlertMutation.isPending}
                className="sm:col-span-2 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Create Smart Job Alert
              </button>
            </div>

            <div className="space-y-2.5">
              {(alertsQuery.data?.results ?? []).map((a: any) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{a.name}</span>
                      <StatusBadge status={a.is_paused ? "PAUSED" : "ACTIVE"} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {a.keywords || "All keywords"} · {a.frequency} · Min {a.min_relevance_threshold}%
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleAlertMutation.mutate({ id: a.id, paused: a.is_paused })}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                      title={a.is_paused ? "Resume alert" : "Pause alert"}
                    >
                      {a.is_paused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => deleteAlertMutation.mutate(a.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete alert"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Recommendation History */}
      {tab === "history" && (
        <Card className="p-5">
          <h2 className="font-bold text-slate-900 mb-4">SmartMatch Recommendation Audit History</h2>
          {(historyQuery.data?.results ?? []).length === 0 ? (
            <EmptyState title="No recommendation history yet" description="Events will appear as recommendations are recalculated or saved." />
          ) : (
            <div className="space-y-2">
              {(historyQuery.data?.results ?? []).map((h: any) => (
                <div key={h.id} className="flex items-center justify-between gap-4 p-3 rounded-lg border border-slate-100 bg-slate-50 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{h.job_title || h.candidate_name}</span>{" "}
                    <span className="text-slate-500">({h.event})</span>
                    <p className="text-slate-600 mt-0.5">{h.details}</p>
                  </div>
                  <span className="font-bold text-indigo-700 shrink-0">{Math.round(Number(h.match_score))}%</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Match Explanation Modal */}
      <AnimatePresence>
        {selectedRec && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{selectedRec.job_title}</h3>
                  <p className="text-sm text-indigo-700">{selectedRec.company_name}</p>
                </div>
                <button onClick={() => setSelectedRec(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <AnimatedMatchRing score={Number(selectedRec.match_score)} size={76} />
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-900">Model: {selectedRec.model_version_tag}</p>
                  <p>{selectedRec.explanation_summary}</p>
                </div>
              </div>

              <ScoreBreakdownBars rec={selectedRec} />

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Explanation Highlights</h4>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {(selectedRec.explanation_points || []).map((pt: string, i: number) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>{selectedRec.fairness_note}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ===================== RECRUITER SMARTMATCH WORKSPACE =====================

export const RecruiterSmartMatchPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [minExperience, setMinExperience] = useState("");
  const [location, setLocation] = useState("");
  const [page, setPage] = useState(1);
  const [noteTarget, setNoteTarget] = useState<any | null>(null);
  const [noteText, setNoteText] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["recruiter-smartmatch-jobs-list"],
    queryFn: () => jobsApi.list({ status: "PUBLISHED" }).then((r) => r.data.results ?? []),
  });

  const candidatesQuery = useQuery({
    queryKey: ["recruiter-smartmatch-candidates", selectedJobId, tab, q, minScore, minExperience, location, page],
    queryFn: () => {
      const params: Record<string, string> = {
        tab,
        page: String(page),
        ...(q ? { q } : {}),
        ...(Number(minScore) > 0 ? { min_score: minScore } : {}),
        ...(minExperience ? { min_experience: minExperience } : {}),
        ...(location ? { location } : {}),
      };
      if (selectedJobId) {
        return nexoraApi.recruiterSmartMatchJobCandidates(selectedJobId, params).then((r) => r.data);
      }
      return nexoraApi.recruiterSmartMatchCandidates(params).then((r) => r.data);
    },
  });

  const refreshJobMutation = useMutation({
    mutationFn: (jobId: string) => nexoraApi.recruiterSmartMatchRefreshJob(jobId),
    onSuccess: () => {
      pushToast("Candidate SmartMatch recalculation queued for selected job.", "success");
      queryClient.invalidateQueries({ queryKey: ["recruiter-smartmatch-candidates"] });
    },
    onError: (err: unknown) => pushToast(getApiErrorMessage(err, "Unable to recalculate job recommendations."), "error"),
  });

  const actionMutation = useMutation({
    mutationFn: ({
      id,
      action,
      payload,
    }: {
      id: string;
      action: "shortlist" | "add-to-pool" | "note" | "invite" | "move-to-pipeline";
      payload?: Record<string, unknown>;
    }) => nexoraApi.recruiterSmartMatchAction(id, action, payload),
    onSuccess: (res, vars) => {
      const stage = res?.data?.application_status;
      if (vars.action === "move-to-pipeline" && stage) {
        pushToast(`Candidate is in hiring pipeline (${String(stage).replace(/_/g, " ")}).`, "success");
      } else {
        pushToast(`Action '${vars.action}' recorded successfully.`, "success");
      }
      setNoteTarget(null);
      setNoteText("");
      queryClient.invalidateQueries({ queryKey: ["recruiter-smartmatch-candidates"] });
    },
    onError: (err: unknown) => {
      pushToast(getApiErrorMessage(err, "Recruiter action failed."), "error");
    },
  });

  const results = candidatesQuery.data?.results ?? [];

  const tierDistribution = useMemo(() => {
    const strong = results.filter((r: any) => Number(r.match_score) >= 75).length;
    const good = results.filter((r: any) => Number(r.match_score) >= 50 && Number(r.match_score) < 75).length;
    const partial = results.filter((r: any) => Number(r.match_score) < 50).length;
    return [
      { tier: "75%+ Strong", count: strong },
      { tier: "50-74% Good", count: good },
      { tier: "<50% Partial", count: partial },
    ];
  }, [results]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            Recruiter SmartMatch Workspace
          </div>
          <h1 className="text-2xl font-bold text-slate-900">AI-Recommended Candidates for Your Jobs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Automatically discovers consented & applicant talent matching your job requirements with transparent explanations.
          </p>
        </div>
        {selectedJobId && (
          <button
            onClick={() => refreshJobMutation.mutate(selectedJobId)}
            disabled={refreshJobMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshJobMutation.isPending ? "animate-spin" : ""}`} />
            Refresh Selected Job Matches
          </button>
        )}
      </div>

      {/* Filters + Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-2 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            {[
              ["all", "All Candidates"],
              ["new", "Newly Matching"],
              ["saved", "Shortlisted & Saved"],
              ["reviewed", "Previously Reviewed"],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <select
              value={selectedJobId}
              onChange={(e) => {
                setSelectedJobId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="">All Published Company Jobs</option>
              {(jobsQuery.data ?? []).map((j: any) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, skill, or summary..."
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              placeholder="Location filter..."
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <select
              value={minScore}
              onChange={(e) => {
                setMinScore(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="0">Any Relevance</option>
              <option value="50">50%+ Match</option>
              <option value="65">65%+ Strong Match</option>
              <option value="80">80%+ Top Match</option>
            </select>
            <input
              type="number"
              min={0}
              value={minExperience}
              onChange={(e) => {
                setMinExperience(e.target.value);
                setPage(1);
              }}
              placeholder="Min experience (years)"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Current Pool Score Tiers
          </h3>
          <div className="h-28">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tierDistribution}>
                <XAxis dataKey="tier" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Candidate List */}
      {candidatesQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-56" />
          ))}
        </div>
      ) : candidatesQuery.isError ? (
        <ErrorBanner
          message="Could not load candidate recommendations."
          onRetry={() => candidatesQuery.refetch()}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="No matching candidate recommendations yet"
          description="Publish an active job or select a job above and click Refresh Selected Job Matches to discover eligible candidates."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {results.map((rec: any, idx: number) => (
              <motion.div
                key={rec.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.03 }}
              >
                <Card className="p-5 flex flex-col justify-between h-full hover:shadow-md transition">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/app/candidates/${rec.candidate}`}
                            className="text-lg font-bold text-slate-900 hover:text-indigo-600"
                          >
                            {rec.candidate_name}
                          </Link>
                          <StatusBadge status={rec.status} />
                          {rec.open_to_work && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200">
                              Open to Work
                            </span>
                          )}
                          {rec.application_status && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-medium border border-indigo-200">
                              {String(rec.application_status).replace(/_/g, " ")}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-indigo-700 mt-0.5">
                          Recommended for: {rec.job_title}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {rec.candidate_headline || "Professional Profile"} · {rec.total_experience_years} yrs exp ·{" "}
                          {rec.candidate_location || "Location unspecified"} · {rec.preferred_work_mode}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {rec.can_view_contact_details && rec.candidate_email
                            ? `Contact: ${rec.candidate_email}`
                            : "Contact details protected by candidate privacy settings"}
                        </p>
                      </div>
                      <AnimatedMatchRing score={Number(rec.match_score)} />
                    </div>

                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 mt-3">
                      {rec.explanation_summary}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(rec.matching_skills || []).map((s: string) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium"
                        >
                          ✓ {s}
                        </span>
                      ))}
                      {(rec.missing_skills || []).slice(0, 4).map((s: string) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium"
                        >
                          Missing: {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/candidates/${rec.candidate}`}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      View Profile
                    </Link>
                    <button
                      onClick={() => actionMutation.mutate({ id: rec.id, action: "shortlist" })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Shortlist
                    </button>
                    <button
                      onClick={() => actionMutation.mutate({ id: rec.id, action: "add-to-pool" })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      Talent Pool
                    </button>
                    <button
                      onClick={() => setNoteTarget(rec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Note
                    </button>
                    {!rec.has_applied ? (
                      rec.can_invite ? (
                        <button
                          onClick={() => actionMutation.mutate({ id: rec.id, action: "invite" })}
                          disabled={actionMutation.isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Invite to Apply
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title="Candidate has not opted into direct recruiter communication. You can Shortlist, add to Talent Pool, or add Notes."
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-100 text-slate-400 text-xs font-medium cursor-not-allowed"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Invite Restricted
                        </button>
                      )
                    ) : ["APPLIED", "UNDER_REVIEW", "RESUME_REVIEW", "SCREENING"].includes(rec.application_status) ? (
                      <button
                        onClick={() => actionMutation.mutate({ id: rec.id, action: "move-to-pipeline" })}
                        disabled={actionMutation.isPending}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Move to Pipeline
                      </button>
                    ) : (
                      <Link
                        to="/app/pipeline"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                      >
                        <Briefcase className="h-3.5 w-3.5" />
                        In Pipeline
                      </Link>
                    )}
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
          <PaginationBar
            count={candidatesQuery.data?.count ?? 0}
            page={page}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Internal Note Modal */}
      {noteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Internal Note for {noteTarget.candidate_name}</h3>
            <textarea
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write authorized hiring team evaluation note..."
              className="w-full p-3 rounded-lg border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setNoteTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  actionMutation.mutate({
                    id: noteTarget.id,
                    action: "note",
                    payload: { content: noteText },
                  })
                }
                disabled={!noteText.trim() || actionMutation.isPending}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                Save Note
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
