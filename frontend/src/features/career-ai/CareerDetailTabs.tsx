import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  FileText,
  Layers,
  Plus,
  Sparkles,
  Square,
  Target,
  Trash2,
  UserCheck,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { candidatesApi, jobsApi, resumesApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { ResumeAtsCheckerCard } from "../../components/resumes/ResumeAtsCheckerCard";
import { Card, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

const ROLE_PRESETS = [
  "Full Stack Engineer",
  "Data Engineer",
  "AI Engineer",
  "ML Engineer",
  "Backend Engineer",
  "Frontend Engineer",
  "DevOps Engineer",
  "Data Analyst",
  "SDET",
];

/* ─────────────────────────── SKILL GAP TAB ─────────────────────────── */
export const SkillGapTab: React.FC<{
  targetRole: string;
  setTargetRole: (v: string) => void;
  gaps: any[] | undefined;
  refetchGaps: () => Promise<unknown>;
  onJumpToRoadmap: (role: string) => void;
  onJumpToMock: (role: string) => void;
}> = ({ targetRole, setTargetRole, gaps, refetchGaps, onJumpToRoadmap, onJumpToMock }) => {
  const { pushToast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [running, setRunning] = useState(false);

  const { data: jobsData } = useQuery({
    queryKey: ["career-ai-public-jobs"],
    queryFn: () => jobsApi.publicList({ page_size: "20" }).then((r) => r.data.results),
  });

  const handleAnalyze = async () => {
    if (running) return;
    setRunning(true);
    try {
      await nexoraApi.runSkillGap(
        selectedJobId ? { target_job: selectedJobId } : { target_role: targetRole || "Full Stack Engineer" }
      );
      await refetchGaps();
      pushToast("Skill gap analysis generated.");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to run skill gap analysis."), "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">AI Skill Gap Navigator</h2>
            <p className="text-xs text-slate-500">
              Compare your Career Passport skills against a target role or any live published NEXORA job posting.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ROLE_PRESETS.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setSelectedJobId("");
                setTargetRole(role);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                !selectedJobId && targetRole === role
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-12 gap-3 items-center">
          <input
            value={targetRole}
            onChange={(e) => {
              setSelectedJobId("");
              setTargetRole(e.target.value);
            }}
            placeholder="Custom Target Role (e.g. Data Engineer, Cloud Architect)"
            className="md:col-span-5 px-3 py-2 border rounded-lg text-sm"
          />
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            aria-label="Compare against published job"
            className="md:col-span-4 px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="">Or compare against a live NEXORA job...</option>
            {(jobsData ?? []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} · {j.company_name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={running}
            onClick={handleAnalyze}
            className="md:col-span-3 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
          >
            {running ? "Analyzing..." : "Analyze Skill Gap"}
          </button>
        </div>
      </Card>

      {!gaps?.length ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Run your first Skill Gap analysis above to inspect matched skills, gaps, and prioritized learning modules.
        </Card>
      ) : (
        gaps.map((g: any) => (
          <Card key={g.id} className="p-5 space-y-4">
            <div className="flex flex-wrap justify-between items-start gap-3">
              <div>
                <h3 className="font-bold text-lg text-slate-900">{g.target_role}</h3>
                <p className="text-xs text-slate-500">
                  {g.existing_skills.length} matched · {g.related_skills?.length || 0} transferable ·{" "}
                  {g.missing_skills.length} to learn
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200">
                  {g.coverage_percentage}% Skill Coverage
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await nexoraApi.deleteSkillGap(g.id);
                    await refetchGaps();
                    pushToast("Skill gap report removed.");
                  }}
                  aria-label={`Delete ${g.target_role} gap`}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-indigo-600 transition-all"
                style={{ width: `${Math.min(100, Math.max(4, g.coverage_percentage))}%` }}
              />
            </div>

            <div className="grid md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <p className="font-bold text-emerald-800">Existing Skills ({g.existing_skills.length})</p>
                <div className="flex flex-wrap gap-1">
                  {g.existing_skills.length ? (
                    g.existing_skills.map((s: string) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-white text-emerald-700 border border-emerald-200 font-medium">
                        ✓ {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-emerald-700/70">Add skills to your Career Passport to match automatically.</span>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <p className="font-bold text-amber-800">Transferable / Related ({g.related_skills?.length || 0})</p>
                <div className="flex flex-wrap gap-1">
                  {(g.related_skills || []).length ? (
                    g.related_skills.map((s: string) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-white text-amber-800 border border-amber-200 font-medium">
                        ~ {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-amber-700/70">No partial overlaps detected.</span>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1.5">
                <p className="font-bold text-rose-800">Missing Target Skills ({g.missing_skills.length})</p>
                <div className="flex flex-wrap gap-1">
                  {g.missing_skills.length ? (
                    g.missing_skills.map((s: string) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-white text-rose-700 border border-rose-200 font-medium">
                        ! {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-emerald-700 font-semibold">All baseline skills covered!</span>
                  )}
                </div>
              </div>
            </div>

            {(g.learning_recommendations || []).length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" /> Prioritized Learning Plan
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {g.learning_recommendations.map((rec: any, idx: number) => (
                    <div key={`${rec.skill}-${idx}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-900">{rec.skill}</strong>
                        <div className="flex items-center gap-1.5">
                          {rec.estimated_hours && (
                            <span className="text-[10px] text-slate-500 inline-flex items-center gap-0.5">
                              <Clock className="h-3 w-3" /> {rec.estimated_hours}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              rec.priority === "HIGH"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-indigo-100 text-indigo-700"
                            }`}
                          >
                            {rec.priority}
                          </span>
                        </div>
                      </div>
                      <p className="text-slate-600">{rec.topic}</p>
                      {rec.practice_milestone && (
                        <p className="text-teal-700 font-medium">Project Goal: {rec.practice_milestone}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => onJumpToRoadmap(g.target_role)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
              >
                <Target className="h-3.5 w-3.5" /> Build Career Roadmap <ArrowRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onJumpToMock(g.target_role)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100"
              >
                <Sparkles className="h-3.5 w-3.5" /> Practice Mock Interview <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </Card>
        ))
      )}
    </div>
  );
};

/* ─────────────────────────── CAREER ROADMAP TAB ─────────────────────────── */
export const CareerRoadmapTab: React.FC<{
  targetRole: string;
  setTargetRole: (v: string) => void;
  roadmaps: any[] | undefined;
  refetchRoadmaps: () => Promise<unknown>;
}> = ({ targetRole, setTargetRole, roadmaps, refetchRoadmaps }) => {
  const { pushToast } = useToast();
  const [level, setLevel] = useState("FRESHER");
  const [creating, setCreating] = useState(false);

  const handleGenerate = async () => {
    if (!targetRole.trim() || creating) return;
    setCreating(true);
    try {
      await nexoraApi.createRoadmap({ career_goal: targetRole.trim(), current_level: level });
      await refetchRoadmaps();
      pushToast("Personalized roadmap created.");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to generate roadmap."), "error");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Personalized Learning Roadmap</h2>
          <p className="text-xs text-slate-500">
            Generate a staged skill-closing roadmap with hands-on capstone milestones tailored to your experience level.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ROLE_PRESETS.slice(0, 6).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setTargetRole(role)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                targetRole === role
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-12 gap-3 items-center">
          <input
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Career Goal (e.g. Data Engineer, Full Stack Engineer)"
            className="sm:col-span-6 px-3 py-2 border rounded-lg text-sm"
          />
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            aria-label="Current experience level"
            className="sm:col-span-3 px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="FRESHER">Fresher / Student</option>
            <option value="JUNIOR">Junior (1-2 yrs)</option>
            <option value="MID">Mid-Level (3-5 yrs)</option>
            <option value="SENIOR">Senior (5+ yrs)</option>
          </select>
          <button
            type="button"
            disabled={creating || !targetRole.trim()}
            onClick={handleGenerate}
            className="sm:col-span-3 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
          >
            {creating ? "Generating..." : "Generate Roadmap"}
          </button>
        </div>
      </Card>

      {!roadmaps?.length ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No roadmaps yet. Pick a career goal & level above to generate a step-by-step milestone plan.
        </Card>
      ) : (
        roadmaps.map((rm: any) => {
          const doneCount = (rm.milestones || []).filter((ms: any) => ms.is_completed).length;
          const totalCount = (rm.milestones || []).length;
          return (
            <Card key={rm.id} className="p-5 space-y-4">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div>
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Target className="h-4 w-4 text-brand-600" /> {rm.career_goal}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Level: <span className="font-semibold text-slate-700">{rm.current_level}</span> ·{" "}
                    {doneCount} of {totalCount} milestones completed
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                    {rm.progress_percentage}% Complete
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await nexoraApi.deleteRoadmap(rm.id);
                      await refetchRoadmaps();
                      pushToast("Roadmap deleted.");
                    }}
                    aria-label={`Delete ${rm.career_goal} roadmap`}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.max(3, rm.progress_percentage))}%` }}
                />
              </div>

              {(rm.target_skills || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 mr-1">Focus Skills:</span>
                  {rm.target_skills.map((sk: string) => (
                    <span key={sk} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-2.5">
                {rm.milestones.map((ms: any) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={async () => {
                      await nexoraApi.toggleMilestone(rm.id, ms.id);
                      await refetchRoadmaps();
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 text-sm ${
                      ms.is_completed
                        ? "bg-emerald-50/50 border-emerald-200"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {ms.is_completed ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <div className="space-y-1">
                      <p className={`font-semibold ${ms.is_completed ? "line-through text-slate-400" : "text-slate-900"}`}>
                        {ms.title}
                      </p>
                      {ms.description && <p className="text-xs text-slate-600">{ms.description}</p>}
                      {ms.suggested_project && (
                        <p className="text-xs text-teal-700 font-medium">
                          Hands-On Deliverable: {ms.suggested_project}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
};

/* ─────────────────────────── MOCK INTERVIEW TAB ─────────────────────────── */
export const MockInterviewTab: React.FC<{
  mockRole: string;
  setMockRole: (v: string) => void;
  mocks: any[] | undefined;
  refetchMocks: () => Promise<unknown>;
  onInvalidateReadiness: () => void;
}> = ({ mockRole, setMockRole, mocks, refetchMocks, onInvalidateReadiness }) => {
  const { pushToast } = useToast();
  const [mockType, setMockType] = useState("TECHNICAL");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeStepByMock, setActiveStepByMock] = useState<Record<string, number>>({});
  const [starting, setStarting] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const handleStart = async () => {
    if (!mockRole.trim() || starting) return;
    setStarting(true);
    try {
      await nexoraApi.startMockInterview({ target_role: mockRole.trim(), interview_type: mockType });
      await refetchMocks();
      pushToast("5-question mock interview ready.");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Could not start mock interview."), "error");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">AI Mock Interview Simulator</h2>
          <p className="text-xs text-slate-500">
            Practice 5 role-tailored Technical, Behavioral, or HR questions with AI rubric evaluation and improvement tips.
          </p>
        </div>
        <div className="grid sm:grid-cols-12 gap-3 items-center">
          <input
            value={mockRole}
            onChange={(e) => setMockRole(e.target.value)}
            className="sm:col-span-6 px-3 py-2 border rounded-lg text-sm"
            placeholder="Target Role (e.g. Data Engineer, Backend Engineer)"
          />
          <select
            value={mockType}
            onChange={(e) => setMockType(e.target.value)}
            aria-label="Interview round type"
            className="sm:col-span-3 px-3 py-2 border rounded-lg text-sm bg-white"
          >
            <option value="TECHNICAL">Technical Round</option>
            <option value="BEHAVIORAL">Behavioral (STAR)</option>
            <option value="HR">HR & Culture</option>
          </select>
          <button
            type="button"
            disabled={starting || !mockRole.trim()}
            onClick={handleStart}
            className="sm:col-span-3 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
          >
            {starting ? "Preparing..." : "Start 5-Q Practice"}
          </button>
        </div>
      </Card>

      {!mocks?.length ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          Launch your first role-specific mock interview session above to begin practicing.
        </Card>
      ) : (
        mocks.map((m: any) => {
          const questions = m.questions || [];
          const answeredCount = questions.filter((q: any) => Boolean(q.ai_feedback)).length;
          const activeIdx = Math.min(activeStepByMock[m.id] ?? 0, Math.max(0, questions.length - 1));
          const currentQ = questions[activeIdx];

          return (
            <Card key={m.id} className="p-5 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">
                    {m.target_role} · {m.interview_type}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Progress: {answeredCount} / {questions.length} answered
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.status} />
                  <button
                    type="button"
                    onClick={async () => {
                      await nexoraApi.deleteMockInterview(m.id);
                      await refetchMocks();
                      pushToast("Mock interview deleted.");
                    }}
                    aria-label={`Delete ${m.target_role} mock`}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Question Stepper Pills */}
              <div className="flex flex-wrap gap-2">
                {questions.map((q: any, idx: number) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveStepByMock({ ...activeStepByMock, [m.id]: idx })}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      idx === activeIdx
                        ? "bg-slate-900 text-white border-slate-900"
                        : q.ai_feedback
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {q.ai_feedback && <CheckCircle2 className="h-3 w-3" />}Q{q.order}
                  </button>
                ))}
              </div>

              {currentQ && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
                  <p className="font-bold text-slate-900">
                    Question {currentQ.order} of {questions.length}: {currentQ.question_text}
                  </p>
                  {currentQ.ai_feedback ? (
                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-lg bg-white border border-slate-200">
                        <p className="font-semibold text-slate-500 uppercase text-[10px] mb-1">Your Response</p>
                        <p className="text-slate-800 whitespace-pre-line">{currentQ.user_answer}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-teal-50/80 border border-teal-200">
                        <p className="font-bold text-teal-800 mb-0.5">{currentQ.ai_feedback}</p>
                        <p className="text-amber-800">
                          <strong>Next Improvement:</strong> {currentQ.suggested_improvements}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] text-slate-500">
                        Tip: Aim for 60-150 words. Cover context/architecture, why you chose that trade-off, and measurable impact.
                      </p>
                      <textarea
                        rows={4}
                        value={answers[currentQ.id] || ""}
                        onChange={(e) => setAnswers({ ...answers, [currentQ.id]: e.target.value })}
                        placeholder="Write your structured interview answer here..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={submittingId === currentQ.id || !answers[currentQ.id]?.trim()}
                          onClick={async () => {
                            if (!answers[currentQ.id]?.trim()) return;
                            setSubmittingId(currentQ.id);
                            try {
                              await nexoraApi.answerMockQuestion(m.id, currentQ.id, answers[currentQ.id]);
                              await refetchMocks();
                              onInvalidateReadiness();
                              if (activeIdx + 1 < questions.length) {
                                setActiveStepByMock({ ...activeStepByMock, [m.id]: activeIdx + 1 });
                              }
                              pushToast("AI evaluation generated.");
                            } catch (err) {
                              pushToast(getApiErrorMessage(err, "Unable to evaluate answer."), "error");
                            } finally {
                              setSubmittingId(null);
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                        >
                          {submittingId === currentQ.id ? "Evaluating..." : "Submit Answer & Get Feedback"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {m.overall_feedback && (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 font-medium">
                  <strong>Session Summary:</strong> {m.overall_feedback}
                </div>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
};

/* ─────────────────────────── RESUME STUDIO TAB ─────────────────────────── */
export const ResumeStudioTab: React.FC<{
  targetRole: string;
  studioDocs: any[] | undefined;
  refetchStudio: () => Promise<unknown>;
}> = ({ targetRole, studioDocs, refetchStudio }) => {
  const { pushToast } = useToast();
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [studioTitle, setStudioTitle] = useState("My NEXORA Resume");
  const [studioTemplate, setStudioTemplate] = useState("MODERN_TECH");
  const [studioRole, setStudioRole] = useState(targetRole || "Full Stack Engineer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [studioSummary, setStudioSummary] = useState("");
  const [studioSkills, setStudioSkills] = useState("Python, Django, React.js, PostgreSQL");
  const [expItems, setExpItems] = useState<{ job_title: string; company_name: string; description: string }[]>([]);
  const [projItems, setProjItems] = useState<{ title: string; description: string; technologies: string[] }[]>([]);
  const [eduItems, setEduItems] = useState<{ degree: string; field_of_study: string; institution: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["candidate-me"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
  });
  const { data: uploadedResumes } = useQuery({
    queryKey: ["my-resumes"],
    queryFn: () => resumesApi.list().then((r) => r.data.results),
  });

  useEffect(() => {
    if (profile && !fullName && !editingDocId) {
      setFullName(profile.full_name || "");
      setEmail(profile.email || "");
      setPhone(profile.phone || "");
      setLocation(profile.location || "");
      setLinkedinUrl(profile.linkedin_url || "");
      setGithubUrl(profile.github_url || "");
    }
  }, [profile, fullName, editingDocId]);

  const handleImportPassport = () => {
    if (!profile) {
      pushToast("Career Passport profile is still loading.", "error");
      return;
    }
    setFullName(profile.full_name || "");
    setEmail(profile.email || "");
    setPhone(profile.phone || "");
    setLocation(profile.location || "");
    setLinkedinUrl(profile.linkedin_url || "");
    setGithubUrl(profile.github_url || "");
    if (profile.career_goal) setStudioRole(profile.career_goal);
    if (profile.summary) setStudioSummary(profile.summary);
    if (profile.skills?.length) {
      setStudioSkills(profile.skills.map((s) => s.canonical_name).join(", "));
    }
    setExpItems(
      (profile.experience_entries || []).map((e) => ({
        job_title: e.job_title,
        company_name: e.company_name,
        description: e.description || "",
      }))
    );
    setProjItems(
      (profile.projects || []).map((p) => ({
        title: p.title,
        description: p.description || "",
        technologies: p.technologies || [],
      }))
    );
    setEduItems(
      (profile.education_entries || []).map((ed) => ({
        degree: ed.degree,
        field_of_study: ed.field_of_study || "",
        institution: ed.institution,
      }))
    );
    pushToast("Imported authentic sections from your Career Passport!");
  };

  const loadDraftIntoEditor = (d: any) => {
    const c = d.content_json || {};
    setEditingDocId(d.id);
    setStudioTitle(d.title || "Resume Draft");
    setStudioTemplate(d.template_name || "MODERN_TECH");
    setStudioRole(d.target_role || "");
    setFullName(c.full_name || "");
    setEmail(c.email || "");
    setPhone(c.phone || "");
    setLocation(c.location || "");
    setLinkedinUrl(c.linkedin_url || "");
    setGithubUrl(c.github_url || "");
    setStudioSummary(c.summary || "");
    setStudioSkills(Array.isArray(c.skills) ? c.skills.join(", ") : c.skills || "");
    setExpItems(Array.isArray(c.experience) ? c.experience : []);
    setProjItems(Array.isArray(c.projects) ? c.projects : []);
    setEduItems(Array.isArray(c.education) ? c.education : []);
  };

  const handleSave = async () => {
    if (!studioTitle.trim() || saving) return;
    setSaving(true);
    const payload = {
      title: studioTitle.trim(),
      template_name: studioTemplate,
      target_role: studioRole.trim(),
      content_json: {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        location: location.trim(),
        linkedin_url: linkedinUrl.trim(),
        github_url: githubUrl.trim(),
        summary: studioSummary.trim(),
        skills: studioSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        experience: expItems.filter((e) => e.job_title.trim() || e.company_name.trim()),
        projects: projItems.filter((p) => p.title.trim()),
        education: eduItems.filter((ed) => ed.degree.trim() || ed.institution.trim()),
      },
    };
    try {
      if (editingDocId) {
        await nexoraApi.updateResumeStudio(editingDocId, payload);
        pushToast("Resume draft updated.");
      } else {
        await nexoraApi.createResumeStudio(payload);
        pushToast("Resume Studio draft saved.");
      }
      await refetchStudio();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save resume draft."), "error");
    } finally {
      setSaving(false);
    }
  };

  const skillsList = studioSkills
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Structured Editor */}
        <Card className="lg:col-span-6 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand-600" />
              {editingDocId ? "Edit Studio Draft" : "Resume Studio Builder"}
            </h2>
            <button
              type="button"
              onClick={handleImportPassport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold hover:bg-teal-100"
            >
              <UserCheck className="h-3.5 w-3.5" /> Import Career Passport
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            <input
              value={studioTitle}
              onChange={(e) => setStudioTitle(e.target.value)}
              placeholder="Document Title"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <select
              value={studioTemplate}
              onChange={(e) => setStudioTemplate(e.target.value)}
              aria-label="Resume template"
              className="px-3 py-2 border rounded-lg text-sm bg-white"
            >
              <option value="MODERN_TECH">Modern Tech Template</option>
              <option value="MINIMAL_EXECUTIVE">Minimal Executive Template</option>
              <option value="FRESHER_PORTFOLIO">Fresher Portfolio Template</option>
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              value={studioRole}
              onChange={(e) => setStudioRole(e.target.value)}
              placeholder="Target Role"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub / Portfolio URL"
              className="px-3 py-2 border rounded-lg text-sm"
            />
          </div>

          <textarea
            rows={3}
            value={studioSummary}
            onChange={(e) => setStudioSummary(e.target.value)}
            placeholder="Authentic professional summary & key engineering strengths (never fabricated)"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

          <input
            value={studioSkills}
            onChange={(e) => setStudioSkills(e.target.value)}
            placeholder="Skills (comma-separated)"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

          {/* Experience Section */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-slate-700">Experience ({expItems.length})</span>
              <button
                type="button"
                onClick={() => setExpItems([...expItems, { job_title: "", company_name: "", description: "" }])}
                className="text-xs font-semibold text-indigo-600 inline-flex items-center gap-1 hover:underline"
              >
                <Plus className="h-3 w-3" /> Add Role
              </button>
            </div>
            {expItems.map((exp, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-50 border space-y-1.5 text-xs">
                <div className="flex gap-2">
                  <input
                    value={exp.job_title}
                    onChange={(e) => {
                      const next = [...expItems];
                      next[i] = { ...exp, job_title: e.target.value };
                      setExpItems(next);
                    }}
                    placeholder="Job Title"
                    className="flex-1 px-2 py-1 border rounded bg-white"
                  />
                  <input
                    value={exp.company_name}
                    onChange={(e) => {
                      const next = [...expItems];
                      next[i] = { ...exp, company_name: e.target.value };
                      setExpItems(next);
                    }}
                    placeholder="Company"
                    className="flex-1 px-2 py-1 border rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setExpItems(expItems.filter((_, idx) => idx !== i))}
                    className="text-slate-400 hover:text-rose-600 px-1"
                    aria-label="Remove experience"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={exp.description}
                  onChange={(e) => {
                    const next = [...expItems];
                    next[i] = { ...exp, description: e.target.value };
                    setExpItems(next);
                  }}
                  placeholder="Impact bullet (e.g. Built Django REST APIs cutting query time by 40%)"
                  className="w-full px-2 py-1 border rounded bg-white"
                />
              </div>
            ))}
          </div>

          {/* Projects Section */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-slate-700">Projects ({projItems.length})</span>
              <button
                type="button"
                onClick={() => setProjItems([...projItems, { title: "", description: "", technologies: [] }])}
                className="text-xs font-semibold text-indigo-600 inline-flex items-center gap-1 hover:underline"
              >
                <Plus className="h-3 w-3" /> Add Project
              </button>
            </div>
            {projItems.map((pr, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-50 border space-y-1.5 text-xs">
                <div className="flex gap-2">
                  <input
                    value={pr.title}
                    onChange={(e) => {
                      const next = [...projItems];
                      next[i] = { ...pr, title: e.target.value };
                      setProjItems(next);
                    }}
                    placeholder="Project Title"
                    className="flex-1 px-2 py-1 border rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setProjItems(projItems.filter((_, idx) => idx !== i))}
                    className="text-slate-400 hover:text-rose-600 px-1"
                    aria-label="Remove project"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={pr.description}
                  onChange={(e) => {
                    const next = [...projItems];
                    next[i] = { ...pr, description: e.target.value };
                    setProjItems(next);
                  }}
                  placeholder="Architecture & key outcome"
                  className="w-full px-2 py-1 border rounded bg-white"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={saving || !studioTitle.trim()}
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingDocId ? "Update Draft" : "Save Draft"}
            </button>
            {editingDocId && (
              <button
                type="button"
                onClick={() => setEditingDocId(null)}
                className="px-4 py-2 rounded-lg border text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                New Draft
              </button>
            )}
          </div>
        </Card>

        {/* Right: Live Preview + Saved Drafts */}
        <div className="lg:col-span-6 space-y-5">
          {/* Live Document Preview */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-accent-600" /> Live Resume Preview
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {studioTemplate.replace(/_/g, " ")}
              </span>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-inner space-y-3 text-xs text-slate-800">
              <div
                className={`border-b pb-2.5 ${
                  studioTemplate === "FRESHER_PORTFOLIO"
                    ? "border-teal-600"
                    : studioTemplate === "MINIMAL_EXECUTIVE"
                    ? "border-slate-900"
                    : "border-indigo-700"
                }`}
              >
                <p className="text-lg font-extrabold text-slate-900">{fullName || "Your Name"}</p>
                {studioRole && <p className="font-semibold text-indigo-700">{studioRole}</p>}
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {[email, phone, location, githubUrl].filter(Boolean).join(" · ") || "email · phone · location"}
                </p>
              </div>

              {studioSummary && (
                <div>
                  <p className="font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">Summary</p>
                  <p className="leading-relaxed text-slate-700">{studioSummary}</p>
                </div>
              )}

              {skillsList.length > 0 && (
                <div>
                  <p className="font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">Skills</p>
                  <div className="flex flex-wrap gap-1">
                    {skillsList.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {expItems.length > 0 && (
                <div>
                  <p className="font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">Experience</p>
                  <div className="space-y-1.5">
                    {expItems.map((e, i) => (
                      <div key={i}>
                        <p className="font-bold text-slate-900">
                          {e.job_title} {e.company_name ? `— ${e.company_name}` : ""}
                        </p>
                        {e.description && <p className="text-slate-600">{e.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {projItems.length > 0 && (
                <div>
                  <p className="font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">Projects</p>
                  <div className="space-y-1.5">
                    {projItems.map((p, i) => (
                      <div key={i}>
                        <p className="font-bold text-slate-900">{p.title}</p>
                        {p.description && <p className="text-slate-600">{p.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Saved Studio Resumes */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Saved Studio Drafts</h2>
            {!studioDocs?.length ? (
              <p className="text-xs text-slate-500">Save a draft on the left to edit or export a formatted PDF.</p>
            ) : (
              studioDocs.map((d: any) => (
                <div key={d.id} className="p-3 rounded-lg bg-slate-50 border flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {d.template_name?.replace(/_/g, " ")} {d.target_role ? `· ${d.target_role}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadDraftIntoEditor(d)}
                      className="px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const resp = await nexoraApi.exportResumeStudioPdf(d.id);
                        const url = URL.createObjectURL(new Blob([resp.data]));
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${d.title}.pdf`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await nexoraApi.deleteResumeStudio(d.id);
                        if (editingDocId === d.id) setEditingDocId(null);
                        await refetchStudio();
                        pushToast("Resume draft deleted.");
                      }}
                      aria-label={`Delete ${d.title}`}
                      className="p-1.5 rounded-lg border bg-white text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </Card>

          {/* Uploaded Resume ATS Quality Audit */}
          <ResumeAtsCheckerCard
            resumes={uploadedResumes}
            defaultRole={studioRole || targetRole}
          />
        </div>
      </div>
    </div>
  );
};
