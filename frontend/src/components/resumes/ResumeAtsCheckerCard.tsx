import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card } from "../ui";
import { useToast } from "../../context/ToastContext";
import type { Resume } from "../../types";

interface ResumeAtsCheckerCardProps {
  resumes: Resume[] | undefined;
  defaultRole?: string;
  selectedResumeId?: string;
  onSelectResumeId?: (id: string) => void;
  title?: string;
}

export const ResumeAtsCheckerCard: React.FC<ResumeAtsCheckerCardProps> = ({
  resumes,
  defaultRole = "",
  selectedResumeId: controlledResumeId,
  onSelectResumeId,
  title = "Uploaded Resume ATS Check",
}) => {
  const { pushToast } = useToast();
  const [internalResumeId, setInternalResumeId] = useState("");
  const [targetRole, setTargetRole] = useState(defaultRole);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [atsReport, setAtsReport] = useState<any>(null);
  const [checkingAts, setCheckingAts] = useState(false);

  const activeResumeId = controlledResumeId ?? (internalResumeId || resumes?.[0]?.id || "");

  const { data: jobsData } = useQuery({
    queryKey: ["ats-checker-public-jobs"],
    queryFn: () => jobsApi.publicList({ page_size: "20" }).then((r) => r.data.results),
  });

  useEffect(() => {
    if (defaultRole && !targetRole) setTargetRole(defaultRole);
  }, [defaultRole, targetRole]);

  const runCheck = async (overrideId?: string) => {
    const rid = overrideId || activeResumeId;
    if (!rid || checkingAts) return;
    setCheckingAts(true);
    try {
      const res = await nexoraApi.resumeAnalysis(
        rid,
        selectedJobId || undefined,
        !selectedJobId && targetRole.trim() ? targetRole.trim() : undefined
      );
      setAtsReport(res.data);
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to analyze resume."), "error");
    } finally {
      setCheckingAts(false);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <FileSearch className="h-4 w-4 text-teal-600" /> {title}
          </h3>
          <p className="text-[11px] text-slate-500">
            Inspect category-by-category ATS readiness, exact missing sections, and keyword coverage against a role or live job.
          </p>
        </div>
      </div>

      {!resumes?.length ? (
        <p className="text-xs text-slate-500">
          Upload a PDF or DOCX resume to run automated category-wise ATS completeness &amp; keyword diagnostics here.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-12 gap-2.5">
            <select
              value={activeResumeId}
              onChange={(e) => {
                setInternalResumeId(e.target.value);
                onSelectResumeId?.(e.target.value);
              }}
              aria-label="Select uploaded resume for ATS check"
              className="sm:col-span-4 px-3 py-2 border rounded-lg text-xs bg-white"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.original_filename} ({r.parsing_status})
                </option>
              ))}
            </select>
            <input
              value={targetRole}
              onChange={(e) => {
                setSelectedJobId("");
                setTargetRole(e.target.value);
              }}
              placeholder="Optional target role (e.g. Data Engineer)"
              className="sm:col-span-3 px-3 py-2 border rounded-lg text-xs bg-white"
            />
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              aria-label="Compare resume against a live job"
              className="sm:col-span-3 px-3 py-2 border rounded-lg text-xs bg-white"
            >
              <option value="">Or compare vs live job...</option>
              {(jobsData ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.company_name})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={checkingAts || !activeResumeId}
              onClick={() => runCheck()}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingAts ? "animate-spin" : ""}`} /> Check ATS
            </button>
          </div>

          {atsReport && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-4">
              {/* Top Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-teal-600 shrink-0" />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      Overall ATS Completeness: {atsReport.completeness_score}%
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {atsReport.skills_count} skills parsed · {atsReport.word_count ?? 0} words ·{" "}
                      {atsReport.metric_bullets_detected ?? 0} quantified impact metrics
                      {atsReport.ocr_used ? " · OCR Scan Detected" : ""}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                    atsReport.completeness_score >= 80
                      ? "bg-emerald-100 text-emerald-800"
                      : atsReport.completeness_score >= 60
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {atsReport.completeness_score >= 80
                    ? "ATS Strong"
                    : atsReport.completeness_score >= 60
                    ? "Needs Polish"
                    : "Incomplete"}
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-500 to-indigo-600 transition-all"
                  style={{ width: `${Math.min(100, Math.max(3, atsReport.completeness_score))}%` }}
                />
              </div>

              {/* Per-Category Percentage Breakdown */}
              {(atsReport.categories || []).length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">
                    Category Breakdown &amp; Scores
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {atsReport.categories.map((cat: any) => (
                      <div key={cat.key} className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{cat.name}</span>
                          <span
                            className={`font-extrabold ${
                              cat.score >= 80
                                ? "text-emerald-700"
                                : cat.score >= 50
                                ? "text-amber-700"
                                : "text-rose-700"
                            }`}
                          >
                            {cat.score}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              cat.score >= 80
                                ? "bg-emerald-500"
                                : cat.score >= 50
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${Math.max(4, cat.score)}%` }}
                          />
                        </div>
                        {cat.missing?.length > 0 ? (
                          <p className="text-[11px] text-rose-700">
                            Missing: {cat.missing.join("; ")}
                          </p>
                        ) : (
                          <p className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Complete
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Exact Missing Items Summary */}
              {(atsReport.missing_items || []).length > 0 && (
                <div className="p-3 rounded-lg bg-rose-50/70 border border-rose-200 space-y-1.5">
                  <p className="font-bold text-rose-800 inline-flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" /> What Is Missing ({atsReport.missing_items.length})
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-rose-900">
                    {atsReport.missing_items.map((item: string, idx: number) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Role / Job Keyword Comparison */}
              {atsReport.role_match && (
                <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-indigo-900 inline-flex items-center gap-1">
                      <Target className="h-3.5 w-3.5" /> Role Keyword Alignment: {atsReport.role_match.target_label}
                    </p>
                    <span className="font-extrabold text-indigo-700">
                      {atsReport.role_match.match_percentage}%
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(atsReport.role_match.matched_keywords || []).map((kw: string) => (
                      <span key={kw} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                        ✓ {kw}
                      </span>
                    ))}
                    {(atsReport.role_match.missing_keywords || []).map((kw: string) => (
                      <span key={kw} className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-semibold">
                        Missing: {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Detected Sections + Suggestions */}
              {(atsReport.detected_sections || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-600">Sections Detected:</span>
                  {atsReport.detected_sections.map((sec: string) => (
                    <span key={sec} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 capitalize">
                      {sec}
                    </span>
                  ))}
                </div>
              )}

              {(atsReport.suggestions || []).length > 0 && (
                <div className="space-y-1">
                  <p className="font-bold text-slate-700 inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" /> Actionable ATS Tips
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {atsReport.suggestions.map((s: string, i: number) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(atsReport.job_tailoring_tips || []).length > 0 && (
                <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-900">
                  {atsReport.job_tailoring_tips.map((tip: string, i: number) => (
                    <p key={i}>{tip}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
