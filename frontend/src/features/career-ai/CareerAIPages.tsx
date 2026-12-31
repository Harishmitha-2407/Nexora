import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Award,
  Pencil,
  Rocket,
  Sparkles,
  Trash2,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { candidatesApi, jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { AnimatedCard, CountUpNumber, PageTransition } from "../../components/motion/MotionPrimitives";
import { Card } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { CareerAssistantTab } from "./CareerAssistantTab";
import {
  CareerRoadmapTab,
  MockInterviewTab,
  ResumeStudioTab,
  SkillGapTab,
} from "./CareerDetailTabs";

export const CareerAIHubPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"assistant" | "gap" | "roadmap" | "mock" | "studio">("assistant");

  const { data: convs, refetch: refetchConvs } = useQuery({
    queryKey: ["ai-assistant"],
    queryFn: () => nexoraApi.aiAssistantHistory().then((r) => r.data),
  });

  const [targetRole, setTargetRole] = useState("Full Stack Engineer");
  const { data: gaps, refetch: refetchGaps } = useQuery({
    queryKey: ["skill-gaps"],
    queryFn: () => nexoraApi.skillGaps().then((r) => r.data),
  });
  const { data: roadmaps, refetch: refetchRoadmaps } = useQuery({
    queryKey: ["career-roadmaps"],
    queryFn: () => nexoraApi.roadmaps().then((r) => r.data.results),
  });

  const [mockRole, setMockRole] = useState("Backend Engineer");
  const { data: mocks, refetch: refetchMocks } = useQuery({
    queryKey: ["mock-interviews"],
    queryFn: () => nexoraApi.mockInterviews().then((r) => r.data.results),
  });

  const { data: studioDocs, refetch: refetchStudio } = useQuery({
    queryKey: ["resume-studio"],
    queryFn: () => nexoraApi.resumeStudioList().then((r) => r.data.results),
  });

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-accent-600" /> NEXORA Career AI Studio
          </h1>
          <p className="text-sm text-slate-500">
            Transparent AI guidance for skill gaps, roadmaps, mock interviews, and resume tailoring
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["assistant", "AI Assistant"],
              ["gap", "Skill Gap"],
              ["roadmap", "Career Roadmap"],
              ["mock", "Mock Interview"],
              ["studio", "Resume Studio"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === k ? "bg-accent-600 text-white" : "bg-white border text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "assistant" && <CareerAssistantTab convs={convs} refetchConvs={refetchConvs} />}

      {tab === "gap" && (
        <SkillGapTab
          targetRole={targetRole}
          setTargetRole={setTargetRole}
          gaps={gaps}
          refetchGaps={refetchGaps}
          onJumpToRoadmap={(role) => {
            setTargetRole(role);
            setTab("roadmap");
          }}
          onJumpToMock={(role) => {
            setMockRole(role);
            setTab("mock");
          }}
        />
      )}

      {tab === "roadmap" && (
        <CareerRoadmapTab
          targetRole={targetRole}
          setTargetRole={setTargetRole}
          roadmaps={roadmaps}
          refetchRoadmaps={refetchRoadmaps}
        />
      )}

      {tab === "mock" && (
        <MockInterviewTab
          mockRole={mockRole}
          setMockRole={setMockRole}
          mocks={mocks}
          refetchMocks={refetchMocks}
          onInvalidateReadiness={() => qc.invalidateQueries({ queryKey: ["career-readiness"] })}
        />
      )}

      {tab === "studio" && (
        <ResumeStudioTab
          targetRole={targetRole}
          studioDocs={studioDocs}
          refetchStudio={refetchStudio}
        />
      )}
    </PageTransition>
  );
};

export const FresherLaunchpadPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [proj, setProj] = useState({
    title: "",
    description: "",
    github_url: "",
    live_demo_url: "",
    technologies: "",
  });
  const [subForm, setSubForm] = useState<Record<string, string>>({});

  const { data: readiness } = useQuery({
    queryKey: ["career-readiness"],
    queryFn: () => nexoraApi.careerReadiness().then((r) => r.data),
  });
  const { data: entryJobs } = useQuery({
    queryKey: ["fresher-jobs"],
    queryFn: () => jobsApi.publicList({ experience_level: "FRESHER" }).then((r) => r.data.results),
  });
  const { data: challenges } = useQuery({
    queryKey: ["career-challenges"],
    queryFn: () => nexoraApi.challenges().then((r) => r.data.results),
  });
  const { data: profile } = useQuery({
    queryKey: ["candidate-me"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
  });

  return (
    <PageTransition className="space-y-6">
      <div className="bg-gradient-to-r from-navy-900 via-indigo-950 to-teal-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-teal-300 text-xs font-semibold">
            <Rocket className="h-3.5 w-3.5" /> Fresher & Student Launchpad
          </span>
          <h1 className="text-2xl font-bold mt-2">Launch Your Engineering Career</h1>
          <p className="text-sm text-slate-300 mt-1 max-w-xl">
            Build your project portfolio, complete practical career challenges, and discover entry-level & internship roles.
          </p>
        </div>
        {readiness && (
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 min-w-[220px] text-center border border-white/15">
            <p className="text-xs uppercase text-teal-200 font-semibold">Career Readiness Indicator</p>
            <p className="text-4xl font-extrabold mt-1">
              <CountUpNumber value={readiness.overall_score} suffix="%" />
            </p>
            <p className="text-[11px] text-slate-300 mt-1">Explainable prep guide</p>
          </div>
        )}
      </div>

      {readiness && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Readiness Factor Breakdown</h2>
          <div className="grid sm:grid-cols-5 gap-3">
            {readiness.factors.map((f) => (
              <div key={f.name} className="p-3 rounded-lg bg-slate-50 border text-xs">
                <p className="text-slate-500">{f.name}</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{f.score}%</p>
                <p className="text-[10px] text-slate-400">Weight: {Math.round(f.weight * 100)}%</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">{readiness.disclaimer}</p>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Project Portfolio Builder</h2>
          {!profile?.projects?.length ? (
            <p className="text-xs text-slate-500">
              No portfolio projects yet. Add your first real project below to strengthen Career Readiness.
            </p>
          ) : (
            <div className="space-y-2.5">
              {profile.projects.map((p: any) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{p.title}</p>
                    {p.description && <p className="text-slate-600">{p.description}</p>}
                    {(p.technologies ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {p.technologies.map((tech: string) => (
                          <span key={tech} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3 pt-0.5">
                      {p.github_url && (
                        <a href={p.github_url} target="_blank" rel="noreferrer" className="text-brand-600 font-semibold hover:underline">
                          GitHub Repo →
                        </a>
                      )}
                      {p.live_demo_url && (
                        <a href={p.live_demo_url} target="_blank" rel="noreferrer" className="text-teal-700 font-semibold hover:underline">
                          Live Demo →
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProjId(p.id);
                        setProj({
                          title: p.title || "",
                          description: p.description || "",
                          github_url: p.github_url || "",
                          live_demo_url: p.live_demo_url || "",
                          technologies: (p.technologies || []).join(", "),
                        });
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-indigo-600"
                      title="Edit project"
                      aria-label={`Edit ${p.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await nexoraApi.deletePassportProject(p.id);
                          await Promise.all([
                            qc.invalidateQueries({ queryKey: ["candidate-me"] }),
                            qc.invalidateQueries({ queryKey: ["career-readiness"] }),
                            qc.invalidateQueries({ queryKey: ["member-passport"] }),
                          ]);
                          if (editingProjId === p.id) {
                            setEditingProjId(null);
                            setProj({ title: "", description: "", github_url: "", live_demo_url: "", technologies: "" });
                          }
                          pushToast("Project deleted from portfolio.");
                        } catch (err) {
                          pushToast(getApiErrorMessage(err, "Unable to delete project."), "error");
                        }
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-600"
                      title="Delete project"
                      aria-label={`Delete ${p.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="pt-3 border-t space-y-2">
            <p className="text-xs font-bold text-slate-700">
              {editingProjId ? "Update Project" : "Add New Portfolio Project"}
            </p>
            <input
              placeholder="Project Title"
              value={proj.title}
              onChange={(e) => setProj({ ...proj, title: e.target.value })}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                placeholder="GitHub URL"
                value={proj.github_url}
                onChange={(e) => setProj({ ...proj, github_url: e.target.value })}
                className="w-full px-3 py-1.5 border rounded-lg text-sm"
              />
              <input
                placeholder="Live Demo URL (optional)"
                value={proj.live_demo_url}
                onChange={(e) => setProj({ ...proj, live_demo_url: e.target.value })}
                className="w-full px-3 py-1.5 border rounded-lg text-sm"
              />
            </div>
            <input
              placeholder="Tech Stack (comma-separated)"
              value={proj.technologies}
              onChange={(e) => setProj({ ...proj, technologies: e.target.value })}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
            <textarea
              rows={2}
              placeholder="Your architecture & contribution details"
              value={proj.description}
              onChange={(e) => setProj({ ...proj, description: e.target.value })}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!proj.title.trim()) return;
                  try {
                    const payload = {
                      title: proj.title.trim(),
                      description: proj.description,
                      github_url: proj.github_url,
                      live_demo_url: proj.live_demo_url,
                      technologies: proj.technologies.split(",").map((s) => s.trim()).filter(Boolean),
                    };
                    if (editingProjId) {
                      await nexoraApi.updatePassportProject(editingProjId, payload);
                      pushToast("Project updated!");
                    } else {
                      await nexoraApi.addPassportProject(payload);
                      pushToast("Project added to portfolio.");
                    }
                    setEditingProjId(null);
                    setProj({ title: "", description: "", github_url: "", live_demo_url: "", technologies: "" });
                    await Promise.all([
                      qc.invalidateQueries({ queryKey: ["candidate-me"] }),
                      qc.invalidateQueries({ queryKey: ["career-readiness"] }),
                      qc.invalidateQueries({ queryKey: ["member-passport"] }),
                    ]);
                  } catch (err) {
                    pushToast(getApiErrorMessage(err, "Unable to save project."), "error");
                  }
                }}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
              >
                {editingProjId ? "Save Changes" : "Add Project"}
              </button>
              {editingProjId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProjId(null);
                    setProj({ title: "", description: "", github_url: "", live_demo_url: "", technologies: "" });
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="h-4 w-4 text-accent-600" /> Practical Career Challenges
            </h2>
            {challenges?.map((ch: any) => (
              <div key={ch.id} className="p-3.5 rounded-lg bg-slate-50 border space-y-2 text-xs">
                <div className="flex justify-between">
                  <strong className="text-sm text-slate-900">{ch.title}</strong>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                    {ch.difficulty}
                  </span>
                </div>
                <p className="text-slate-600">{ch.description}</p>
                <div className="flex gap-2">
                  <input
                    placeholder="GitHub submission URL"
                    value={subForm[ch.id] || ""}
                    onChange={(e) => setSubForm({ ...subForm, [ch.id]: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 border rounded-lg bg-white"
                  />
                  <button
                    onClick={async () => {
                      try {
                        await nexoraApi.submitChallenge(ch.id, { github_url: subForm[ch.id] || "" });
                        pushToast("Challenge submission recorded!");
                      } catch (err) {
                        pushToast(getApiErrorMessage(err), "error");
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                  >
                    Submit
                  </button>
                </div>
              </div>
            ))}
          </Card>

          <Card className="p-5 space-y-2">
            <h2 className="text-base font-bold text-slate-900">Entry-Level & Fresher Openings</h2>
            {!entryJobs?.length ? (
              <p className="text-xs text-slate-500">Check Browse Jobs for all openings.</p>
            ) : (
              entryJobs.map((j) => (
                <Link
                  key={j.id}
                  to={`/candidate/jobs/${j.slug}`}
                  className="block p-3 rounded-lg border hover:border-brand-400 text-sm"
                >
                  <p className="font-semibold text-slate-900">{j.title}</p>
                  <p className="text-xs text-slate-500">
                    {j.company_name} · {j.location}
                  </p>
                </Link>
              ))
            )}
          </Card>
        </div>
      </div>
    </PageTransition>
  );
};
