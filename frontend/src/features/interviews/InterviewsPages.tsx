import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar as BigCalendar, dateFnsLocalizer } from "react-big-calendar";
import { format, getDay, parse, startOfWeek } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { applicationsApi, companiesApi, interviewsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, EmptyState, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getDefaultScheduleWindow(): { start: string; end: string } {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { start: toLocalDateTimeInput(start), end: toLocalDateTimeInput(end) };
}

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales: { "en-US": enUS },
});

export const InterviewCalendarPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const defaultWindow = useMemo(() => getDefaultScheduleWindow(), []);
  const [showModal, setShowModal] = useState(Boolean(searchParams.get("schedule_for")));
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    application: searchParams.get("schedule_for") || "",
    interviewer_id: "",
    interview_type: "TECHNICAL",
    mode: "VIDEO",
    scheduled_start: defaultWindow.start,
    scheduled_end: defaultWindow.end,
    meeting_link: "",
    location: "",
    instructions: "",
  });

  const { data: interviews, isLoading } = useQuery({
    queryKey: ["interviews-list"],
    queryFn: () => interviewsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });

  const { data: apps } = useQuery({
    queryKey: ["apps-for-interview"],
    queryFn: () => applicationsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });

  const { data: members } = useQuery({
    queryKey: ["members-for-interview"],
    queryFn: () => companiesApi.members({ page_size: "100" }).then((r) => r.data.results),
  });

  const events = useMemo(
    () =>
      (interviews || [])
        .filter((iv) => iv.status !== "CANCELLED")
        .map((iv) => ({
          id: iv.id,
          title: `${iv.candidate_name} (${iv.interview_type})`,
          start: new Date(iv.scheduled_start),
          end: new Date(iv.scheduled_end),
        })),
    [interviews]
  );

  const scheduleMutation = useMutation({
    mutationFn: () => {
      setFormError("");
      if (!form.application) {
        throw new Error("Please select a candidate application.");
      }
      if (!form.interviewer_id) {
        throw new Error("Please assign an interviewer.");
      }
      if (!form.scheduled_start || !form.scheduled_end) {
        throw new Error("Please select both date and time for Start and End.");
      }
      const startDate = new Date(form.scheduled_start);
      const endDate = new Date(form.scheduled_end);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        throw new Error("Invalid start or end date/time. Please enter a complete date and time.");
      }
      if (endDate <= startDate) {
        throw new Error("Interview End time must be after Start time.");
      }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      return interviewsApi.schedule({
        application: form.application,
        interviewer_ids: [form.interviewer_id],
        interview_type: form.interview_type,
        mode: form.mode,
        scheduled_start: startDate.toISOString(),
        scheduled_end: endDate.toISOString(),
        timezone_name: tz,
        meeting_link: form.meeting_link.trim(),
        location: form.location.trim(),
        instructions: form.instructions.trim(),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interviews-list"] });
      qc.invalidateQueries({ queryKey: ["apps-for-interview"] });
      setFormError("");
      setShowModal(false);
      pushToast("Interview scheduled and notifications sent.");
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err);
      setFormError(msg);
      pushToast(msg, "error");
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Interview Calendar & Scheduling</h1>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Schedule Interview
        </button>
      </div>

      <Card className="p-4 h-[520px]">
        <BigCalendar localizer={localizer} events={events} startAccessor="start" endAccessor="end" />
      </Card>

      {isLoading ? (
        <SkeletonBlock className="h-48" />
      ) : !interviews?.length ? (
        <EmptyState title="No interviews scheduled" description="Schedule an interview from the button above." />
      ) : (
        <div className="grid gap-3">
          {interviews.map((iv) => (
            <Card key={iv.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Link to={`/app/interviews/${iv.id}`} className="font-semibold text-slate-900 hover:text-brand-600">
                    {iv.candidate_name} — {iv.job_title}
                  </Link>
                  <StatusBadge status={iv.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {iv.interview_type} · {iv.mode} · {new Date(iv.scheduled_start).toLocaleString()}
                </p>
              </div>
              <Link
                to={`/app/interviews/${iv.id}`}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-slate-50"
              >
                Manage & Feedback →
              </Link>
            </Card>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Schedule Interview</h3>
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setShowModal(false);
                }}
                aria-label="Close schedule modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {formError}
              </div>
            )}
            <div className="space-y-3">
              <select
                value={form.application}
                onChange={(e) => setForm({ ...form, application: e.target.value })}
                aria-label="Select Application"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="">Select Application...</option>
                {apps?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.candidate_name} — {a.job_title} ({a.status})
                  </option>
                ))}
              </select>
              <select
                value={form.interviewer_id}
                onChange={(e) => setForm({ ...form, interviewer_id: e.target.value })}
                aria-label="Assign Interviewer"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="">Assign Interviewer...</option>
                {members?.map((m) => (
                  <option key={m.user} value={m.user}>
                    {m.full_name} ({m.role_code})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.interview_type}
                  onChange={(e) => setForm({ ...form, interview_type: e.target.value })}
                  aria-label="Interview Type"
                  className="px-3 py-2 border rounded-lg text-sm"
                >
                  <option value="HR">HR Interview</option>
                  <option value="TECHNICAL">Technical</option>
                  <option value="CODING">Coding</option>
                  <option value="MANAGERIAL">Managerial</option>
                  <option value="FINAL">Final</option>
                </select>
                <select
                  value={form.mode}
                  onChange={(e) => setForm({ ...form, mode: e.target.value })}
                  aria-label="Interview Mode"
                  className="px-3 py-2 border rounded-lg text-sm"
                >
                  <option value="VIDEO">Video</option>
                  <option value="ONSITE">On-site</option>
                  <option value="PHONE">Phone</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-600 block mb-1">Start Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.scheduled_start}
                    onChange={(e) => {
                      const val = e.target.value;
                      let nextEnd = form.scheduled_end;
                      const parsedStart = new Date(val);
                      const parsedEnd = new Date(form.scheduled_end);
                      if (!Number.isNaN(parsedStart.getTime()) && (!form.scheduled_end || Number.isNaN(parsedEnd.getTime()) || parsedEnd <= parsedStart)) {
                        nextEnd = toLocalDateTimeInput(new Date(parsedStart.getTime() + 60 * 60 * 1000));
                      }
                      setForm({ ...form, scheduled_start: val, scheduled_end: nextEnd });
                    }}
                    aria-label="Interview Start"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600 block mb-1">End Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.scheduled_end}
                    onChange={(e) => setForm({ ...form, scheduled_end: e.target.value })}
                    aria-label="Interview End"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
              </div>
              {form.mode === "ONSITE" ? (
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Office Location / Room (e.g. Floor 3, Room B)"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
              ) : (
                <input
                  value={form.meeting_link}
                  onChange={(e) => setForm({ ...form, meeting_link: e.target.value })}
                  placeholder="Meeting URL (e.g. https://meet.google.com/...)"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
              )}
              <textarea
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder="Instructions for candidate & interviewer (optional)"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setShowModal(false);
                }}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => scheduleMutation.mutate()}
                disabled={scheduleMutation.isPending || !form.application || !form.interviewer_id}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold disabled:opacity-50"
              >
                {scheduleMutation.isPending ? "Scheduling..." : "Confirm Schedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const InterviewDetailFeedbackPage: React.FC = () => {
  const { id } = useParams();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [fb, setFb] = useState({
    technical_rating: 4,
    problem_solving_rating: 4,
    communication_rating: 4,
    experience_rating: 4,
    role_competency_rating: 4,
    strengths: "",
    areas_for_improvement: "",
    comments: "",
    recommendation: "HIRE",
  });

  const { data: iv, isLoading } = useQuery({
    queryKey: ["interview-detail", id],
    queryFn: () => interviewsApi.detail(id!).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <SkeletonBlock className="h-64" />;
  if (!iv) return <EmptyState title="Interview not found" description="Unable to load interview." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              {iv.candidate_name} — {iv.interview_type}
            </h1>
            <StatusBadge status={iv.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {iv.job_title} · {new Date(iv.scheduled_start).toLocaleString()}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={async () => {
              await interviewsApi.attendance(iv.id, "COMPLETED");
              qc.invalidateQueries({ queryKey: ["interview-detail", id] });
              pushToast("Marked interview completed.");
            }}
            className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
          >
            Mark Completed
          </button>
          <button
            onClick={async () => {
              await interviewsApi.cancel(iv.id, "Cancelled by coordinator");
              qc.invalidateQueries({ queryKey: ["interview-detail", id] });
              pushToast("Interview cancelled.", "info");
            }}
            className="px-3 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Submit Interview Evaluation</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["technical_rating", "Technical (1-5)"],
              ["problem_solving_rating", "Problem Solving (1-5)"],
              ["communication_rating", "Communication (1-5)"],
              ["experience_rating", "Experience (1-5)"],
              ["role_competency_rating", "Role Competency (1-5)"],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={fb[key as keyof typeof fb]}
                  onChange={(e) => setFb({ ...fb, [key]: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 border rounded-lg"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs text-slate-600 mb-1">Recommendation</label>
              <select
                value={fb.recommendation}
                onChange={(e) => setFb({ ...fb, recommendation: e.target.value })}
                className="w-full px-3 py-1.5 border rounded-lg"
              >
                <option value="STRONG_HIRE">Strong Hire</option>
                <option value="HIRE">Hire</option>
                <option value="HOLD">Hold</option>
                <option value="NO_HIRE">No Hire</option>
              </select>
            </div>
          </div>
          <textarea
            rows={2}
            placeholder="Strengths"
            value={fb.strengths}
            onChange={(e) => setFb({ ...fb, strengths: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <textarea
            rows={2}
            placeholder="Areas for improvement"
            value={fb.areas_for_improvement}
            onChange={(e) => setFb({ ...fb, areas_for_improvement: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <button
            onClick={async () => {
              try {
                await interviewsApi.submitFeedback(iv.id, fb);
                qc.invalidateQueries({ queryKey: ["interview-detail", id] });
                pushToast("Evaluation submitted.");
              } catch (err) {
                pushToast(getApiErrorMessage(err), "error");
              }
            }}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
          >
            Submit Evaluation
          </button>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Panel Feedback Comparison</h2>
          {!iv.feedback_entries.length ? (
            <p className="text-sm text-slate-500">No interviewer evaluations submitted yet.</p>
          ) : (
            iv.feedback_entries.map((entry) => (
              <div key={entry.id} className="p-4 rounded-lg bg-slate-50 border space-y-1 text-sm">
                <div className="flex justify-between items-center">
                  <strong>{entry.interviewer_name}</strong>
                  <StatusBadge status={entry.recommendation} />
                </div>
                <p className="text-xs text-slate-600">Overall Score: {entry.overall_rating} / 5.0</p>
                {entry.strengths && <p className="text-xs text-slate-700">Strengths: {entry.strengths}</p>}
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};
