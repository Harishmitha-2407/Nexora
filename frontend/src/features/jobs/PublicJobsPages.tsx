import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Briefcase, Building2, Clock, MapPin, Search } from "lucide-react";
import { jobsApi } from "../../api/endpoints";
import { Card, EmptyState, PaginationBar, SkeletonBlock, StatusBadge } from "../../components/ui";
import { NexoraLogo } from "../../components/ui/NexoraLogo";
import { useAuth } from "../../context/AuthContext";
import { MEMBER_ROLE_CODES } from "../../types";

export const PublicHeader: React.FC = () => {
  const { user } = useAuth();
  return (
    <header className="bg-navy-900 text-white border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/jobs">
          <NexoraLogo light />
        </Link>
        <div className="flex items-center gap-3">
          {user ? (
            <Link
              to={MEMBER_ROLE_CODES.includes(user.role_code) ? "/candidate/dashboard" : "/app/dashboard"}
              className="px-4 py-2 rounded-lg bg-brand-600 text-sm font-semibold hover:bg-brand-700"
            >
              Go to NEXORA
            </Link>
          ) : (
            <>
              <Link to="/login" className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white">
                Sign In
              </Link>
              <Link
                to="/register/member"
                className="px-4 py-2 rounded-lg bg-brand-600 text-sm font-semibold hover:bg-brand-700"
              >
                Join NEXORA
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export const PublicJobsBoardPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [workMode, setWorkMode] = useState("");
  const [empType, setEmpType] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["public-jobs", search, workMode, empType, page],
    queryFn: () =>
      jobsApi
        .publicList({
          ...(search ? { search } : {}),
          ...(workMode ? { work_mode: workMode } : {}),
          ...(empType ? { employment_type: empType } : {}),
          page: String(page),
        })
        .then((r) => r.data),
  });

  const content = (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-navy-900 to-indigo-900 text-white rounded-2xl p-6 sm:p-8 shadow-md">
        <h1 className="text-2xl sm:text-3xl font-bold">Explore Open Positions</h1>
        <p className="text-slate-300 mt-1 text-sm sm:text-base">
          Discover verified opportunities powered by transparent AI skill matching.
        </p>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, skill (e.g. Python, React), or location..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white text-slate-900 text-sm focus:outline-none"
            />
          </div>
          <select
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value)}
            className="px-3 py-2.5 rounded-lg bg-white text-slate-900 text-sm"
          >
            <option value="">All Work Modes</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ON_SITE">On-site</option>
          </select>
          <select
            value={empType}
            onChange={(e) => setEmpType(e.target.value)}
            className="px-3 py-2.5 rounded-lg bg-white text-slate-900 text-sm"
          >
            <option value="">All Job Types</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="PART_TIME">Part-time</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="CONTRACT">Contract</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
      ) : !data?.results?.length ? (
        <EmptyState
          title="No active jobs match your criteria"
          description="Try clearing your search filters or check back soon for new openings."
        />
      ) : (
        <div className="grid gap-4">
          {data.results.map((job) => (
            <Card key={job.id} className="p-5 hover:border-brand-300 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      to={embedded ? `/candidate/jobs/${job.slug}` : `/jobs/${job.slug}`}
                      className="text-lg font-semibold text-slate-900 hover:text-brand-600"
                    >
                      {job.title}
                    </Link>
                    <StatusBadge status={job.work_mode} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" /> {job.company_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {job.location || "Flexible"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {job.min_experience}–{job.max_experience} yrs
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5" /> {job.employment_type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.skills.slice(0, 6).map((sk) => (
                      <span
                        key={sk.id}
                        className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                      >
                        {sk.canonical_name}
                      </span>
                    ))}
                  </div>
                </div>
                <Link
                  to={embedded ? `/candidate/jobs/${job.slug}` : `/jobs/${job.slug}`}
                  className="shrink-0 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 text-center"
                >
                  View & Apply
                </Link>
              </div>
            </Card>
          ))}
          <PaginationBar page={page} count={data.count} onPageChange={setPage} />
        </div>
      )}
    </div>
  );

  if (embedded) return content;
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="max-w-6xl mx-auto px-4 py-8">{content}</main>
    </div>
  );
};

export const PublicJobDetailPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: job, isLoading } = useQuery({
    queryKey: ["public-job", slug],
    queryFn: () => jobsApi.publicDetail(slug!).then((r) => r.data),
    enabled: !!slug,
  });

  const body = isLoading ? (
    <SkeletonBlock className="h-72" />
  ) : !job ? (
    <EmptyState title="Job not found" description="This job posting may have been closed or archived." />
  ) : (
    <Card className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {job.company_name} · {job.location || "Remote"} · {job.employment_type.replace(/_/g, " ")}
          </p>
          {job.salary_min && job.salary_max && (
            <p className="text-sm font-semibold text-emerald-700 mt-2">
              Compensation: {job.currency} {Number(job.salary_min).toLocaleString()} –{" "}
              {Number(job.salary_max).toLocaleString()}
            </p>
          )}
        </div>
        <button
          onClick={() => {
            if (!user) navigate("/login");
            else if (MEMBER_ROLE_CODES.includes(user.role_code)) navigate(`/candidate/jobs/${job.slug}/apply`);
          }}
          className="px-5 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
        >
          {MEMBER_ROLE_CODES.includes(user?.role_code || ("NONE" as any))
            ? "Apply Now"
            : "Sign in as Member to Apply"}
        </button>
      </div>

      <div className="space-y-4 text-sm text-slate-700">
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-1">Role Description</h2>
          <p className="whitespace-pre-line">{job.description}</p>
        </div>
        {job.responsibilities && (
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">Responsibilities</h2>
            <p className="whitespace-pre-line">{job.responsibilities}</p>
          </div>
        )}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-2">Required & Preferred Skills</h2>
          <div className="flex flex-wrap gap-2">
            {job.skills.map((sk) => (
              <span
                key={sk.id}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                  sk.is_required
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                {sk.canonical_name} {sk.is_required ? "(Required)" : "(Preferred)"}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );

  if (embedded) return body;
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="max-w-4xl mx-auto px-4 py-8">{body}</main>
    </div>
  );
};
