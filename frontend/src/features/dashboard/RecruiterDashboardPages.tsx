import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { analyticsApi, auditApi, authApi, companiesApi, jobsApi } from "../../api/endpoints";
import { SharedUpdatesDashboardWidget } from "../../components/social/LinkedInSocial";
import { Card, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

const PIE_COLORS = ["#4F46E5", "#0D9488", "#F59E0B", "#EC4899", "#10B981", "#64748B"];

export const RecruiterDashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-dashboard"],
    queryFn: () => analyticsApi.dashboard().then((r) => r.data),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
        <SkeletonBlock className="h-80" />
      </div>
    );
  }

  const kpiCards = [
    { label: "Total Jobs", value: data.kpis.total_jobs },
    { label: "Active Jobs", value: data.kpis.active_jobs },
    { label: "Draft Jobs", value: data.kpis.draft_jobs },
    { label: "Closed Jobs", value: data.kpis.closed_jobs },
    { label: "Total Candidates", value: data.kpis.total_candidates },
    { label: "Total Applications", value: data.kpis.total_applications },
    { label: "New Applications", value: data.kpis.new_applications },
    { label: "Shortlisted", value: data.kpis.shortlisted_candidates },
    { label: "Interviews Scheduled", value: data.kpis.interviews_scheduled },
    { label: "Offers Sent", value: data.kpis.offers_sent },
    { label: "Candidates Hired", value: data.kpis.candidates_hired },
    { label: "Rejected", value: data.kpis.rejected_applications },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recruitment Dashboard</h1>
          <p className="text-sm text-slate-500">
            Live hiring metrics · Avg Time to Hire: <strong>{data.rates.average_time_to_hire_days} days</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/app/jobs/new"
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
          >
            + Create Job
          </Link>
          <Link
            to="/app/pipeline"
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Open Pipeline
          </Link>
        </div>
      </div>

      {/* 12 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((k) => (
          <Card key={k.label} className="p-4">
            <p className="text-[11px] font-semibold text-slate-500 uppercase truncate">{k.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{k.value}</p>
          </Card>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Recruitment Funnel</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.recruitment_funnel} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis dataKey="stage" type="category" width={135} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4F46E5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Applications Over Time</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.applications_over_time}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#0D9488" fill="#CCFBF1" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Applications by Job</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.job_wise_applications}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="job_title" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="applications" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Source-Wise Candidates</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.source_wise_candidates}
                  dataKey="count"
                  nameKey="source"
                  outerRadius={75}
                  label
                >
                  {data.charts.source_wise_candidates.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Pending Recruiter Actions</h2>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex justify-between text-sm">
              <span>Unreviewed Applications</span>
              <strong>{data.widgets.pending_recruiter_actions.unreviewed_applications}</strong>
            </div>
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 flex justify-between text-sm">
              <span>Offers Pending Approval</span>
              <strong>{data.widgets.pending_recruiter_actions.offers_pending_approval}</strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 flex justify-between text-sm">
              <span>Interviews Awaiting Feedback</span>
              <strong>{data.widgets.pending_recruiter_actions.interviews_missing_feedback}</strong>
            </div>
          </div>
        </Card>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-600" /> Recent Applications
          </h2>
          <div className="space-y-2.5 text-sm">
            {data.widgets.recent_applications.length === 0 && (
              <p className="text-slate-500 text-xs">No applications yet.</p>
            )}
            {data.widgets.recent_applications.map((a) => (
              <Link
                key={a.id}
                to={`/app/applications/${a.id}`}
                className="block p-2.5 rounded-lg border border-slate-100 hover:bg-slate-50"
              >
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-900">{a.candidate_name}</span>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{a.job_title}</p>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-accent-600" /> Upcoming Interviews
          </h2>
          <div className="space-y-2.5 text-sm">
            {data.widgets.upcoming_interviews.length === 0 && (
              <p className="text-slate-500 text-xs">No upcoming interviews.</p>
            )}
            {data.widgets.upcoming_interviews.map((iv) => (
              <Link
                key={iv.id}
                to={`/app/interviews/${iv.id}`}
                className="block p-2.5 rounded-lg border border-slate-100 hover:bg-slate-50"
              >
                <p className="font-medium text-slate-900">{iv.candidate_name}</p>
                <p className="text-xs text-slate-500">
                  {iv.job_title} · {new Date(iv.scheduled_start).toLocaleString()}
                </p>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-600" /> Top AI-Matched Candidates
          </h2>
          <div className="space-y-2.5 text-sm">
            {data.widgets.top_matching_candidates.length === 0 && (
              <p className="text-slate-500 text-xs">Run AI matching on a job to rank candidates.</p>
            )}
            {data.widgets.top_matching_candidates.map((m) => (
              <Link
                key={m.id}
                to={`/app/candidates/${m.candidate_id}`}
                className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{m.candidate_name}</p>
                  <p className="text-xs text-slate-500 truncate">{m.job_title}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold">
                  {m.overall_score.toFixed(0)}%
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {data.widgets.jobs_requiring_attention.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" /> Jobs Requiring Attention
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {data.widgets.jobs_requiring_attention.map((j) => (
              <Link key={j.id} to={`/app/jobs/${j.id}`} className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
                <p className="font-semibold text-sm text-slate-900">{j.title}</p>
                <p className="text-xs text-slate-600 mt-1">
                  {j.applications_count} applicants · Deadline: {j.application_deadline || "None"}
                </p>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* LinkedIn-Style Shared Updates & Post Composer visible to Recruiters & Candidates */}
      <SharedUpdatesDashboardWidget heading="Community Feed & Share Hiring Update (Recruiters & Candidates)" />
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const isSuper = user?.role_code === "SUPER_ADMIN";

  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => analyticsApi.dashboard().then((r) => r.data),
  });

  const { data: currentCompany, isLoading: compLoading } = useQuery({
    queryKey: ["admin-current-company"],
    queryFn: () => companiesApi.current().then((r) => r.data),
    enabled: !isSuper,
  });

  const { data: companyMembers, refetch: refetchMembers } = useQuery({
    queryKey: ["admin-company-members"],
    queryFn: () => companiesApi.members().then((r) => r.data.results ?? []),
    enabled: !isSuper,
  });

  const { data: companyDepts } = useQuery({
    queryKey: ["admin-company-depts"],
    queryFn: () => companiesApi.departments().then((r) => r.data.results ?? []),
    enabled: !isSuper,
  });

  const { data: companyTeams } = useQuery({
    queryKey: ["admin-company-teams"],
    queryFn: () => companiesApi.teams().then((r) => r.data.results ?? []),
    enabled: !isSuper,
  });

  const { data: companySettings } = useQuery({
    queryKey: ["admin-company-settings"],
    queryFn: () => companiesApi.settings().then((r) => r.data),
    enabled: !isSuper,
  });

  const { data: auditData } = useQuery({
    queryKey: ["admin-audit-preview"],
    queryFn: () => auditApi.list({ page_size: "6" }).then((r) => r.data.results ?? []),
  });

  const { data: users, refetch: refetchUsers } = useQuery({
    queryKey: ["platform-users"],
    queryFn: () => authApi.adminUsers().then((r) => r.data.results),
    enabled: isSuper,
  });

  const { data: companies, refetch: refetchCompanies } = useQuery({
    queryKey: ["platform-companies"],
    queryFn: () => companiesApi.platformCompanies().then((r) => r.data.results),
    enabled: isSuper,
  });

  if (analyticsLoading || (!isSuper && compLoading)) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-24" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isSuper ? "Platform Super Admin Console" : "Company Administration Overview"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isSuper
              ? "Platform-wide tenant oversight, user governance, and hiring analytics."
              : `${currentCompany?.name || "Your Organization"} · ${currentCompany?.industry || "Organization Governance"} · ${currentCompany?.location || "Global"}`}
          </p>
        </div>
        {!isSuper && (
          <div className="flex flex-wrap gap-2">
            <Link
              to="/app/company"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
            >
              <Building2 className="h-3.5 w-3.5" /> Manage Team & Profile
            </Link>
            <Link
              to="/app/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" /> Workflow & AI Settings
            </Link>
            <Link
              to="/app/audit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Audit Logs
            </Link>
          </div>
        )}
      </div>

      {/* Company Admin Overview */}
      {!isSuper && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Team Members", value: companyMembers?.length ?? 0 },
              { label: "Departments", value: companyDepts?.length ?? 0 },
              { label: "Hiring Teams", value: companyTeams?.length ?? 0 },
              { label: "Active Jobs", value: analytics?.kpis.active_jobs ?? 0 },
              { label: "Total Applications", value: analytics?.kpis.total_applications ?? 0 },
              { label: "Candidates Hired", value: analytics?.kpis.candidates_hired ?? 0 },
            ].map((stat) => (
              <Card key={stat.label} className="p-4">
                <p className="text-[11px] font-semibold uppercase text-slate-500">{stat.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="p-5 lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Organization Team & Access Control</h2>
                <Link to="/app/company" className="text-xs font-semibold text-brand-600 hover:underline">
                  Invite / Edit Members →
                </Link>
              </div>
              {!(companyMembers ?? []).length ? (
                <p className="text-sm text-slate-500">No members invited yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-slate-500 border-b">
                      <tr>
                        <th className="py-2">Member</th>
                        <th className="py-2">Role</th>
                        <th className="py-2">Title</th>
                        <th className="py-2">Status</th>
                        <th className="py-2 text-right">Access</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(companyMembers ?? []).map((m) => (
                        <tr key={m.id} className="border-b last:border-0">
                          <td className="py-2.5">
                            <p className="font-medium text-slate-900">{m.full_name}</p>
                            <p className="text-xs text-slate-500">{m.email}</p>
                          </td>
                          <td className="py-2.5 text-xs font-semibold text-slate-700">
                            {m.role_code.replace(/_/g, " ")}
                          </td>
                          <td className="py-2.5 text-xs text-slate-600">{m.job_title || "—"}</td>
                          <td className="py-2.5">
                            <StatusBadge status={m.is_active ? "ACTIVE" : "PAUSED"} />
                          </td>
                          <td className="py-2.5 text-right">
                            {m.user !== user?.id && (
                              <button
                                onClick={async () => {
                                  await companiesApi.updateMember(m.id, { is_active: !m.is_active });
                                  refetchMembers();
                                  pushToast("Team member status updated.");
                                }}
                                className="text-xs font-semibold text-brand-600 hover:underline"
                              >
                                {m.is_active ? "Deactivate" : "Activate"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Hiring Policy & AI Configuration</h2>
              {companySettings ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border">
                    <span className="text-slate-600">Offer Approval Required</span>
                    <strong className="text-slate-900">
                      {companySettings.require_offer_approval ? "Enabled" : "Disabled"}
                    </strong>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border">
                    <span className="text-slate-600">Allow Reapplication</span>
                    <strong className="text-slate-900">
                      {companySettings.allow_reapplication ? "Yes" : "No"}
                    </strong>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border">
                    <span className="text-slate-600">Data Retention Window</span>
                    <strong className="text-slate-900">{companySettings.data_retention_days} days</strong>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border">
                    <span className="text-slate-600">AI Skill / Semantic Weights</span>
                    <strong className="text-slate-900">
                      {Math.round(Number(companySettings.ai_weight_required_skills) * 100)}% /{" "}
                      {Math.round(Number(companySettings.ai_weight_semantic) * 100)}%
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Default company policies active.</p>
              )}

              <div className="pt-2 border-t space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-500">Departments</h3>
                <div className="flex flex-wrap gap-1.5">
                  {!(companyDepts ?? []).length ? (
                    <span className="text-xs text-slate-400">No departments created yet.</span>
                  ) : (
                    (companyDepts ?? []).map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium"
                      >
                        {d.name}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      {analytics?.platform_summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500 uppercase">Total Companies</p>
            <p className="text-2xl font-bold">{analytics.platform_summary.total_companies}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 uppercase">Active Companies</p>
            <p className="text-2xl font-bold">{analytics.platform_summary.active_companies}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 uppercase">Total Jobs</p>
            <p className="text-2xl font-bold">{analytics.kpis.total_jobs}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 uppercase">Total Applications</p>
            <p className="text-2xl font-bold">{analytics.kpis.total_applications}</p>
          </Card>
        </div>
      )}

      {isSuper && companies && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Registered Tenant Companies</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-2">Company</th>
                  <th className="py-2">Industry</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-2.5 font-medium">{c.name}</td>
                    <td className="py-2.5 text-slate-600">{c.industry || "—"}</td>
                    <td className="py-2.5">
                      <StatusBadge status={c.is_active ? "ACTIVE" : "PAUSED"} />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={async () => {
                          await companiesApi.toggleCompanyActive(c.id);
                          refetchCompanies();
                          pushToast("Company status updated.");
                        }}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        {c.is_active ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {isSuper && users && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Platform Users</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-2">Name</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b last:border-0">
                    <td className="py-2.5 font-medium">{u.full_name}</td>
                    <td className="py-2.5 text-slate-600">{u.email}</td>
                    <td className="py-2.5 text-xs">{u.role_code}</td>
                    <td className="py-2.5">
                      <StatusBadge status={u.is_active ? "ACTIVE" : "CLOSED"} />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={async () => {
                          await authApi.toggleUserActive(u.id);
                          refetchUsers();
                          pushToast("User status updated.");
                        }}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {/* Recent Audit Activity */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Security & Hiring Audit Activity</h2>
          <Link to="/app/audit" className="text-xs font-semibold text-brand-600 hover:underline">
            View Full Audit Trail →
          </Link>
        </div>
        {!(auditData ?? []).length ? (
          <p className="text-xs text-slate-500">No audit events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-2">Action</th>
                  <th className="py-2">Module</th>
                  <th className="py-2">Actor</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {(auditData ?? []).map((log) => (
                  <tr key={log.id} className="border-b last:border-0">
                    <td className="py-2 font-semibold text-slate-800">{log.action}</td>
                    <td className="py-2 text-slate-600">{log.module}</td>
                    <td className="py-2 text-slate-600">{log.user_email || "System"}</td>
                    <td className="py-2 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export const ReportsAnalyticsPage: React.FC = () => {
  const { pushToast } = useToast();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [jobId, setJobId] = useState("");

  const { data: jobs } = useQuery({
    queryKey: ["jobs-filter-list"],
    queryFn: () => jobsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });

  const filters = {
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
    ...(jobId ? { job_id: jobId } : {}),
  };

  const { data, isLoading } = useQuery({
    queryKey: ["analytics-reports", dateFrom, dateTo, jobId],
    queryFn: () => analyticsApi.dashboard(filters).then((r) => r.data),
  });

  const handleExport = async (fmt: "csv" | "xlsx" | "pdf") => {
    const resp = await analyticsApi.exportReport(fmt, filters);
    const url = URL.createObjectURL(new Blob([resp.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = `recruitment-report.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${fmt.toUpperCase()} report.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <h1 className="text-2xl font-bold text-slate-900">Analytics & Reports</h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            onClick={() => handleExport("xlsx")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <select
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        >
          <option value="">All Jobs</option>
          {jobs?.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
      </Card>

      {isLoading || !data ? (
        <SkeletonBlock className="h-72" />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              ["Shortlist Ratio", `${data.rates.shortlisting_ratio}%`],
              ["Interview Conv.", `${data.rates.interview_conversion_rate}%`],
              ["Offer Accept Rate", `${data.rates.offer_acceptance_rate}%`],
              ["Hiring Success", `${data.rates.hiring_success_rate}%`],
              ["Avg Time to Hire", `${data.rates.average_time_to_hire_days}d`],
              ["Avg Time to Fill", `${data.rates.average_time_to_fill_days}d`],
            ].map(([label, val]) => (
              <Card key={label} className="p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{val}</p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">Department Hiring Breakdown</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.department_wise_hiring}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="department" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="applications" fill="#4F46E5" name="Applications" />
                    <Bar dataKey="hired" fill="#10B981" name="Hired" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">Interview Outcomes</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.interview_outcomes}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="recommendation" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0D9488" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
