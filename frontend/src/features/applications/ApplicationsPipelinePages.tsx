import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { applicationsApi, companiesApi, jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, ConfirmDialog, EmptyState, PaginationBar, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import type { Application, ApplicationStatus } from "../../types";

const KANBAN_COLUMNS: Array<{ key: ApplicationStatus; label: string }> = [
  { key: "APPLIED", label: "Applied" },
  { key: "RESUME_REVIEW", label: "Resume Review" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "ASSESSMENT", label: "Assessment" },
  { key: "INTERVIEW", label: "Interview" },
  { key: "FINAL_REVIEW", label: "Final Review" },
  { key: "OFFERED", label: "Offered" },
  { key: "HIRED", label: "Hired" },
  { key: "REJECTED", label: "Rejected" },
  { key: "WITHDRAWN", label: "Withdrawn" },
];

export const HiringPipelineKanbanPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [jobFilter, setJobFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [previewApp, setPreviewApp] = useState<Application | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const { data: jobs } = useQuery({
    queryKey: ["pipeline-jobs"],
    queryFn: () => jobsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });
  const { data: depts } = useQuery({
    queryKey: ["departments"],
    queryFn: () => companiesApi.departments().then((r) => r.data.results),
  });

  const { data, isLoading } = useQuery({
    queryKey: ["pipeline-apps", jobFilter, deptFilter],
    queryFn: () =>
      applicationsApi
        .list({
          page_size: "100",
          ...(jobFilter ? { job: jobFilter } : {}),
          ...(deptFilter ? { job__department: deptFilter } : {}),
        })
        .then((r) => r.data.results),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) =>
      applicationsApi.transition(id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline-apps"] });
      pushToast("Pipeline stage updated.");
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: ["pipeline-apps"] });
      pushToast(getApiErrorMessage(err, "Transition rejected by server."), "error");
    },
  });

  const apps = data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Visual Hiring Pipeline</h1>
          <p className="text-sm text-slate-500">
            Drag and drop candidates across stages; all transitions are validated server-side.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="">All Jobs</option>
            {jobs?.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="">All Departments</option>
            {depts?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <SkeletonBlock className="h-96" />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {KANBAN_COLUMNS.map((col) => {
            const colApps = apps.filter(
              (a) =>
                a.status === col.key ||
                (col.key === "RESUME_REVIEW" && (a.status === "UNDER_REVIEW" || a.status === "SCREENING")) ||
                (col.key === "INTERVIEW" && (a.status === "INTERVIEW_SCHEDULED" || a.status === "INTERVIEW_COMPLETED")) ||
                (col.key === "FINAL_REVIEW" && a.status === "SELECTED") ||
                (col.key === "OFFERED" && a.status === "OFFER_SENT")
            );
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId) {
                    transitionMutation.mutate({ id: draggedId, status: col.key });
                    setDraggedId(null);
                  }
                }}
                className="w-72 shrink-0 rounded-xl bg-slate-100/80 border border-slate-200 p-3 flex flex-col max-h-[75vh]"
              >
                <div className="flex items-center justify-between px-1 mb-3">
                  <span className="text-xs font-bold uppercase text-slate-700">{col.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-xs font-semibold text-slate-600 border">
                    {colApps.length}
                  </span>
                </div>
                <div className="space-y-2.5 overflow-y-auto flex-1">
                  {colApps.map((app) => (
                    <div
                      key={app.id}
                      draggable
                      onDragStart={() => setDraggedId(app.id)}
                      onClick={() => setPreviewApp(app)}
                      className="p-3.5 rounded-lg bg-white border border-slate-200 shadow-sm cursor-grab active:cursor-grabbing hover:border-brand-400 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900">{app.candidate_name}</p>
                        {app.match_score !== null && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 text-[11px] font-bold">
                            {app.match_score.toFixed(0)}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">{app.job_title}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{new Date(app.applied_at).toLocaleDateString()}</span>
                        <span>{app.recruiter_name || "Unassigned"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Candidate Preview Modal */}
      {previewApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewApp.candidate_name}</h3>
                <p className="text-sm text-slate-600">{previewApp.job_title}</p>
              </div>
              <StatusBadge status={previewApp.status} />
            </div>
            <p className="text-xs text-slate-500">
              {previewApp.candidate_email} · {previewApp.candidate_experience_years} yrs exp
            </p>
            <div className="flex justify-between pt-3 border-t">
              <Link
                to={`/app/applications/${previewApp.id}`}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
              >
                Open Full Application
              </Link>
              <button onClick={() => setPreviewApp(null)} className="px-4 py-2 rounded-lg border text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const ApplicationListPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<"SHORTLISTED" | "REJECTED" | null>(null);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["apps-list", search, statusFilter, page],
    queryFn: () =>
      applicationsApi
        .list({
          ...(search ? { search } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          page: String(page),
        })
        .then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Applications</h1>
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600">{selectedIds.length} selected</span>
            <button
              onClick={() => setBulkAction("SHORTLISTED")}
              className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              Bulk Shortlist
            </button>
            <button
              onClick={() => setBulkAction("REJECTED")}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
            >
              Bulk Reject
            </button>
          </div>
        )}
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search candidate or job title..."
          className="flex-1 px-3 py-2 border rounded-lg text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        >
          <option value="">All Statuses</option>
          {KANBAN_COLUMNS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </Card>

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !data?.results?.length ? (
        <EmptyState title="No applications found" description="Adjust filters or wait for new applicants." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
              <tr>
                <th className="p-3"></th>
                <th className="p-3">Candidate</th>
                <th className="p-3">Job</th>
                <th className="p-3">AI Match</th>
                <th className="p-3">Status</th>
                <th className="p-3">Applied</th>
                <th className="p-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((app) => (
                <tr key={app.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(app.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, app.id] : prev.filter((x) => x !== app.id)
                        )
                      }
                    />
                  </td>
                  <td className="p-3 font-medium text-slate-900">{app.candidate_name}</td>
                  <td className="p-3 text-slate-600">{app.job_title}</td>
                  <td className="p-3">
                    {app.match_score !== null ? (
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold">
                        {app.match_score.toFixed(0)}%
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="p-3 text-xs text-slate-500">
                    {new Date(app.applied_at).toLocaleDateString()}
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      to={`/app/applications/${app.id}`}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      Review →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-4">
            <PaginationBar page={page} count={data.count} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={!!bulkAction}
        title={`Confirm Bulk ${bulkAction === "SHORTLISTED" ? "Shortlist" : "Reject"}?`}
        message={`Apply this transition to ${selectedIds.length} selected application(s)?`}
        danger={bulkAction === "REJECTED"}
        onCancel={() => setBulkAction(null)}
        onConfirm={async () => {
          if (!bulkAction) return;
          try {
            await applicationsApi.bulkTransition({
              application_ids: selectedIds,
              status: bulkAction,
            });
            setSelectedIds([]);
            setBulkAction(null);
            qc.invalidateQueries({ queryKey: ["apps-list"] });
            pushToast("Bulk action completed.");
          } catch (err) {
            pushToast(getApiErrorMessage(err), "error");
          }
        }}
      />
    </div>
  );
};

export const ApplicationDetailPage: React.FC = () => {
  const { id } = useParams();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [comment, setComment] = useState("");

  const { data: app, isLoading } = useQuery({
    queryKey: ["app-detail", id],
    queryFn: () => applicationsApi.detail(id!).then((r) => r.data),
    enabled: !!id,
  });

  const transition = async (target: ApplicationStatus) => {
    try {
      await applicationsApi.transition(id!, { status: target, comment });
      setComment("");
      qc.invalidateQueries({ queryKey: ["app-detail", id] });
      pushToast(`Application moved to ${target.replace(/_/g, " ")}.`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), "error");
    }
  };

  if (isLoading) return <SkeletonBlock className="h-72" />;
  if (!app) return <EmptyState title="Application not found" description="Unable to load record." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{app.candidate_name}</h1>
            <StatusBadge status={app.status} />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Applied for <strong>{app.job_title}</strong> · {app.candidate_email}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/app/interviews?schedule_for=${app.id}`}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            Schedule Interview
          </Link>
          <Link
            to={`/app/offers?application=${app.id}`}
            className="px-4 py-2 rounded-lg bg-accent-600 text-white text-xs font-semibold"
          >
            Create Offer
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Cover Letter & Screening Answers</h2>
            <p className="text-sm text-slate-700 whitespace-pre-line">
              {app.cover_letter || "No cover letter submitted."}
            </p>
            {app.answers.length > 0 && (
              <div className="pt-3 border-t space-y-2">
                {app.answers.map((ans) => (
                  <div key={ans.id} className="text-sm">
                    <p className="font-medium text-slate-800">{ans.question_text}</p>
                    <p className="text-slate-600">{ans.answer_text}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Status History</h2>
            {app.status_history.map((h) => (
              <div key={h.id} className="p-3 rounded-lg bg-slate-50 border text-xs">
                <p className="font-semibold text-slate-900">
                  {h.from_status ? `${h.from_status} → ` : ""}
                  {h.to_status}
                </p>
                <p className="text-slate-600 mt-0.5">
                  {h.comment} · by {h.changed_by_name} on {new Date(h.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </Card>
        </div>

        <Card className="p-5 space-y-3 h-fit">
          <h2 className="text-base font-semibold text-slate-900">Update Stage</h2>
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Transition note (optional)"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                "UNDER_REVIEW",
                "SCREENING",
                "SHORTLISTED",
                "SELECTED",
                "REJECTED",
              ] as ApplicationStatus[]
            ).map((st) => (
              <button
                key={st}
                onClick={() => transition(st)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border ${
                  st === "REJECTED"
                    ? "border-rose-300 text-rose-700 hover:bg-rose-50"
                    : "border-slate-300 text-slate-800 hover:bg-slate-50"
                }`}
              >
                {st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
