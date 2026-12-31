import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Copy, Edit2, Plus, Search, Sparkles } from "lucide-react";
import { companiesApi, jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, EmptyState, PaginationBar, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import type { JobStatus } from "../../types";

export const RecruiterJobListPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["jobs-list", search, statusFilter, page],
    queryFn: () =>
      jobsApi
        .list({
          ...(search ? { search } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          page: String(page),
        })
        .then((r) => r.data),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, act }: { id: string; act: "publish" | "pause" | "close" | "reopen" | "archive" | "duplicate" }) =>
      jobsApi.action(id, act),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs-list"] });
      pushToast("Job updated.");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Job Vacancies</h1>
        <Link
          to="/app/jobs/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Create Job
        </Link>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job title or skill..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="PAUSED">Paused</option>
          <option value="CLOSED">Closed</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </Card>

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !data?.results?.length ? (
        <EmptyState title="No job vacancies" description="Create your first job opening to start receiving applications." />
      ) : (
        <div className="space-y-3">
          {data.results.map((job) => (
            <Card key={job.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link to={`/app/jobs/${job.id}`} className="text-lg font-semibold text-slate-900 hover:text-brand-600">
                    {job.title}
                  </Link>
                  <StatusBadge status={job.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {job.location || "Remote"} · {job.work_mode} · {job.applications_count} applications · Share URL:{" "}
                  <Link to={`/jobs/${job.slug}`} className="text-brand-600 hover:underline">
                    /jobs/{job.slug}
                  </Link>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/app/jobs/${job.id}/edit`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-slate-50"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </Link>
                <button
                  onClick={() => actionMutation.mutate({ id: job.id, act: "duplicate" })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                {job.status === "DRAFT" && (
                  <button
                    onClick={() => actionMutation.mutate({ id: job.id, act: "publish" })}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Publish
                  </button>
                )}
                {job.status === "PUBLISHED" && (
                  <>
                    <button
                      onClick={() => actionMutation.mutate({ id: job.id, act: "pause" })}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                    >
                      Pause
                    </button>
                    <button
                      onClick={() => actionMutation.mutate({ id: job.id, act: "close" })}
                      className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold"
                    >
                      Close
                    </button>
                  </>
                )}
                {(job.status === "PAUSED" || job.status === "CLOSED") && (
                  <button
                    onClick={() => actionMutation.mutate({ id: job.id, act: "reopen" })}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                  >
                    Reopen
                  </button>
                )}
              </div>
            </Card>
          ))}
          <PaginationBar page={page} count={data.count} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};

export const JobFormPage: React.FC = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const { data: existing } = useQuery({
    queryKey: ["job-detail", id],
    queryFn: () => jobsApi.detail(id!).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: depts } = useQuery({
    queryKey: ["departments"],
    queryFn: () => companiesApi.departments().then((r) => r.data.results),
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    responsibilities: "",
    education_requirements: "",
    min_experience: "0",
    max_experience: "5",
    employment_type: "FULL_TIME",
    work_mode: "HYBRID",
    salary_min: "",
    salary_max: "",
    currency: "USD",
    location: "",
    openings_count: "1",
    application_deadline: "",
    department: "",
    status: "DRAFT" as JobStatus,
    required_skills: "",
    preferred_skills: "",
  });

  useEffect(() => {
    if (existing) {
      setForm({
        title: existing.title,
        description: existing.description,
        responsibilities: existing.responsibilities,
        education_requirements: existing.education_requirements,
        min_experience: existing.min_experience,
        max_experience: existing.max_experience,
        employment_type: existing.employment_type,
        work_mode: existing.work_mode,
        salary_min: existing.salary_min || "",
        salary_max: existing.salary_max || "",
        currency: existing.currency,
        location: existing.location,
        openings_count: String(existing.openings_count),
        application_deadline: existing.application_deadline || "",
        department: existing.department || "",
        status: existing.status,
        required_skills: existing.skills.filter((s) => s.is_required).map((s) => s.canonical_name).join(", "),
        preferred_skills: existing.skills.filter((s) => !s.is_required).map((s) => s.canonical_name).join(", "),
      });
    }
  }, [existing]);

  const handleSubmit = async (publishNow: boolean) => {
    const payload = {
      title: form.title,
      description: form.description,
      responsibilities: form.responsibilities,
      education_requirements: form.education_requirements,
      min_experience: form.min_experience,
      max_experience: form.max_experience,
      employment_type: form.employment_type,
      work_mode: form.work_mode,
      salary_min: form.salary_min || null,
      salary_max: form.salary_max || null,
      currency: form.currency,
      location: form.location,
      openings_count: Number(form.openings_count) || 1,
      application_deadline: form.application_deadline || null,
      department: form.department || null,
      status: publishNow ? "PUBLISHED" : form.status,
      required_skills: form.required_skills.split(",").map((s) => s.trim()).filter(Boolean),
      preferred_skills: form.preferred_skills.split(",").map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (isEdit) {
        await jobsApi.update(id!, payload);
        pushToast("Job updated.");
      } else {
        await jobsApi.create(payload);
        pushToast(publishNow ? "Job published!" : "Job saved as draft.");
      }
      qc.invalidateQueries({ queryKey: ["jobs-list"] });
      navigate("/app/jobs");
    } catch (err) {
      pushToast(getApiErrorMessage(err), "error");
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{isEdit ? "Edit Job Vacancy" : "Create Job Vacancy"}</h1>
      <Card className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Job Title *</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="e.g. Senior Python / Django Engineer"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">General</option>
              {depts?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Bengaluru / Remote"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Employment Type</label>
            <select
              value={form.employment_type}
              onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="FULL_TIME">Full-time</option>
              <option value="PART_TIME">Part-time</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="CONTRACT">Contract</option>
              <option value="TEMPORARY">Temporary</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Work Mode</label>
            <select
              value={form.work_mode}
              onChange={(e) => setForm({ ...form, work_mode: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="HYBRID">Hybrid</option>
              <option value="REMOTE">Remote</option>
              <option value="ON_SITE">On-site</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Min Experience (yrs)</label>
            <input
              type="number"
              step="0.5"
              value={form.min_experience}
              onChange={(e) => setForm({ ...form, min_experience: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Experience (yrs)</label>
            <input
              type="number"
              step="0.5"
              value={form.max_experience}
              onChange={(e) => setForm({ ...form, max_experience: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Salary Min</label>
            <input
              type="number"
              value={form.salary_min}
              onChange={(e) => setForm({ ...form, salary_min: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Salary Max</label>
            <input
              type="number"
              value={form.salary_max}
              onChange={(e) => setForm({ ...form, salary_max: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Required Skills (comma-separated)
          </label>
          <input
            value={form.required_skills}
            onChange={(e) => setForm({ ...form, required_skills: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
            placeholder="Python, Django, PostgreSQL, Docker"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Preferred Skills (comma-separated)
          </label>
          <input
            value={form.preferred_skills}
            onChange={(e) => setForm({ ...form, preferred_skills: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
            placeholder="Celery, AWS, Pytest"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Education Requirements</label>
          <input
            value={form.education_requirements}
            onChange={(e) => setForm({ ...form, education_requirements: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Job Description *</label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Responsibilities</label>
          <textarea
            rows={3}
            value={form.responsibilities}
            onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleSubmit(false)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold hover:bg-slate-50"
          >
            {isEdit ? "Save Changes" : "Save as Draft"}
          </button>
          {!isEdit && (
            <button
              onClick={() => handleSubmit(true)}
              className="px-5 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
            >
              Publish Job
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};

export const RecruiterJobDetailPage: React.FC = () => {
  const { id } = useParams();
  const { data: job, isLoading } = useQuery({
    queryKey: ["job-detail", id],
    queryFn: () => jobsApi.detail(id!).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <SkeletonBlock className="h-64" />;
  if (!job) return <EmptyState title="Job not found" description="Unable to load job details." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
            <StatusBadge status={job.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {job.department_name || "General"} · {job.location} · {job.applications_count} applications
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/app/matching?job=${job.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-600 text-white text-sm font-semibold"
          >
            <Sparkles className="h-4 w-4" /> AI Rank Candidates
          </Link>
          <Link
            to={`/app/jobs/${job.id}/edit`}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
          >
            Edit Job
          </Link>
        </div>
      </div>

      <Card className="p-6 space-y-4 text-sm text-slate-700">
        <p className="whitespace-pre-line">{job.description}</p>
        {job.responsibilities && (
          <div>
            <h3 className="font-semibold text-slate-900">Responsibilities</h3>
            <p className="whitespace-pre-line mt-1">{job.responsibilities}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {job.skills.map((s) => (
            <span key={s.id} className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium">
              {s.canonical_name} {s.is_required ? "(Required)" : "(Preferred)"}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
};
