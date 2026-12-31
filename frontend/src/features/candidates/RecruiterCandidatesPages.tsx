import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Bookmark, Download, FileText, Search, Sparkles, Tag, User, X } from "lucide-react";
import { candidatesApi, jobsApi, matchingApi, resumesApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, EmptyState, PaginationBar, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

export const CandidateDatabasePage: React.FC = () => {
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [skillFilter, setSkillFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [minExp, setMinExp] = useState("");
  const [semanticQuery, setSemanticQuery] = useState("");
  const [hasSearchedSemantic, setHasSearchedSemantic] = useState(false);
  const [semanticResults, setSemanticResults] = useState<
    Array<{
      candidate_id: string;
      full_name: string;
      headline: string;
      location: string;
      total_experience_years: number;
      skills: string[];
      matched_query_skills: string[];
      relevance_score: number;
    }>
  >([]);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["candidates-db", search, skillFilter, locationFilter, minExp, page],
    queryFn: () =>
      candidatesApi
        .list({
          ...(search ? { search } : {}),
          ...(skillFilter ? { skill: skillFilter } : {}),
          ...(locationFilter ? { location: locationFilter } : {}),
          ...(minExp ? { min_exp: minExp } : {}),
          page: String(page),
        })
        .then((r) => r.data),
  });

  const { data: savedSearches, refetch: refetchSaved } = useQuery({
    queryKey: ["saved-searches"],
    queryFn: () => candidatesApi.savedSearches().then((r) => r.data.results),
  });

  const semanticMutation = useMutation({
    mutationFn: (q: string) => matchingApi.semanticSearch(q).then((r) => r.data.results),
    onSuccess: (res) => {
      setHasSearchedSemantic(true);
      setSemanticResults(res);
      pushToast(`Found ${res.length} matching candidate${res.length === 1 ? "" : "s"}.`);
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Candidate Database & AI Search</h1>
        <button
          onClick={async () => {
            await candidatesApi.createSavedSearch({
              name: search || skillFilter || semanticQuery || "Saved Search",
              query_params: { search, skillFilter, locationFilter, minExp, semanticQuery },
              is_semantic: Boolean(semanticQuery),
            });
            refetchSaved();
            pushToast("Search criteria saved.");
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold hover:bg-slate-50"
        >
          <Bookmark className="h-3.5 w-3.5" /> Save Current Search
        </button>
      </div>

      {/* Semantic AI Discovery */}
      <Card className="p-5 bg-gradient-to-r from-indigo-50/70 to-teal-50/70 border-indigo-200 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-600" /> AI Semantic Candidate Discovery
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (semanticQuery.trim()) semanticMutation.mutate(semanticQuery.trim());
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            value={semanticQuery}
            onChange={(e) => setSemanticQuery(e.target.value)}
            placeholder="Describe ideal candidate or skills (e.g. C++, Python Django PostgreSQL, NLP engineer)..."
            className="flex-1 px-3 py-2 rounded-lg border border-indigo-200 bg-white text-sm"
          />
          <button
            type="submit"
            disabled={semanticMutation.isPending || !semanticQuery.trim()}
            className="px-4 py-2 rounded-lg bg-accent-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50"
          >
            {semanticMutation.isPending ? "Searching..." : "Semantic Search"}
          </button>
          {hasSearchedSemantic && (
            <button
              type="button"
              onClick={() => {
                setSemanticQuery("");
                setSemanticResults([]);
                setHasSearchedSemantic(false);
              }}
              className="px-3 py-2 rounded-lg border border-indigo-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </form>
        {hasSearchedSemantic && semanticResults.length === 0 ? (
          <p className="text-xs text-slate-600 pt-1">
            No candidates matched &ldquo;{semanticQuery}&rdquo;. Try broader skills or check candidate filters below.
          </p>
        ) : semanticResults.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {semanticResults.map((r) => (
              <Link
                key={r.candidate_id}
                to={`/app/candidates/${r.candidate_id}`}
                className="p-3 rounded-lg bg-white border border-teal-200 flex items-center justify-between gap-3 hover:border-teal-400 transition"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 truncate">{r.full_name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {r.headline || r.location || "Candidate"} · {r.total_experience_years} yrs
                  </p>
                  {r.matched_query_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {r.matched_query_skills.map((sk) => (
                        <span key={sk} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                          ✓ {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-bold shrink-0">
                  {r.relevance_score}%
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Structured Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Name, title, company..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <input
          value={skillFilter}
          onChange={(e) => {
            setSkillFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Skills (e.g. Python, Docker)"
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <input
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Location"
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <input
          type="number"
          value={minExp}
          onChange={(e) => {
            setMinExp(e.target.value);
            setPage(1);
          }}
          placeholder="Min Experience (yrs)"
          className="px-3 py-2 border rounded-lg text-sm"
        />
      </Card>

      {savedSearches && savedSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Saved searches:</span>
          {savedSearches.map((s) => (
            <span key={s.id} className="inline-flex items-center rounded-full bg-slate-100 text-slate-700 overflow-hidden border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setSearch(String(s.query_params.search || ""));
                  setSkillFilter(String(s.query_params.skillFilter || ""));
                  setLocationFilter(String(s.query_params.locationFilter || ""));
                  setMinExp(String(s.query_params.minExp || ""));
                  const sq = String(s.query_params.semanticQuery || "");
                  setSemanticQuery(sq);
                  setPage(1);
                  if (sq) semanticMutation.mutate(sq);
                }}
                className="px-2.5 py-1 hover:bg-slate-200 font-medium"
              >
                {s.name}
              </button>
              <button
                type="button"
                aria-label={`Delete saved search ${s.name}`}
                onClick={async () => {
                  await candidatesApi.deleteSavedSearch(s.id);
                  refetchSaved();
                }}
                className="px-1.5 py-1 text-slate-400 hover:text-rose-600 hover:bg-slate-200"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !data?.results?.length ? (
        <EmptyState title="No candidates found" description="Try broadening your skill or location filters." />
      ) : (
        <div className="grid gap-3">
          {data.results.map((c) => (
            <Card key={c.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <Link to={`/app/candidates/${c.id}`} className="text-base font-semibold text-slate-900 hover:text-brand-600">
                  {c.full_name}
                </Link>
                <p className="text-xs text-slate-500 mt-0.5">
                  {c.headline || "Candidate"} · {c.location || "Location N/A"} · {c.total_experience_years} yrs exp
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.skills.slice(0, 7).map((sk) => (
                    <span key={sk.id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs">
                      {sk.canonical_name}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                to={`/app/candidates/${c.id}`}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 text-center"
              >
                View Profile
              </Link>
            </Card>
          ))}
          <PaginationBar page={page} count={data.count} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};

export const RecruiterCandidateProfilePage: React.FC = () => {
  const { id } = useParams();
  const { pushToast } = useToast();
  const [noteText, setNoteText] = useState("");
  const [tagText, setTagText] = useState("");

  const { data: candidate, isLoading, refetch } = useQuery({
    queryKey: ["candidate-detail", id],
    queryFn: () => candidatesApi.detail(id!).then((r) => r.data),
    enabled: !!id,
  });

  const { data: notes, refetch: refetchNotes } = useQuery({
    queryKey: ["candidate-notes", id],
    queryFn: () => candidatesApi.notes(id!).then((r) => r.data),
    enabled: !!id,
  });

  const { data: resumes } = useQuery({
    queryKey: ["candidate-resumes-recruiter", id],
    queryFn: () => resumesApi.list({ candidate: id! }).then((r) => r.data.results),
    enabled: !!id,
  });

  if (isLoading) return <SkeletonBlock className="h-72" />;
  if (!candidate) return <EmptyState title="Candidate not found" description="You may not have permission to view this candidate." />;

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-lg">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{candidate.full_name}</h1>
            <p className="text-sm text-slate-600">{candidate.headline || candidate.email}</p>
            <p className="text-xs text-slate-500 mt-1">
              {candidate.location} · {candidate.total_experience_years} yrs experience · {candidate.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {candidate.company_tags?.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium">
              <Tag className="h-3 w-3" /> {t.name}
            </span>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Summary & Skills</h2>
            <p className="text-sm text-slate-700">{candidate.summary || "No summary provided."}</p>
            <div className="flex flex-wrap gap-1.5">
              {candidate.skills.map((s) => (
                <span key={s.id} className="px-2.5 py-1 rounded-md bg-slate-100 text-xs font-medium">
                  {s.canonical_name}
                </span>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Resumes</h2>
            {!resumes?.length ? (
              <p className="text-sm text-slate-500">No resumes uploaded.</p>
            ) : (
              resumes.map((r) => (
                <div key={r.id} className="p-3 rounded-lg border flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 text-brand-600" />
                    <span>{r.original_filename}</span>
                    <StatusBadge status={r.parsing_status} />
                  </div>
                  <button
                    onClick={async () => {
                      const resp = await resumesApi.downloadBlob(r.id);
                      const url = URL.createObjectURL(new Blob([resp.data]));
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = r.original_filename;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                </div>
              ))
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Tags</h2>
            <div className="flex gap-2">
              <input
                value={tagText}
                onChange={(e) => setTagText(e.target.value)}
                placeholder="Add tag (e.g. Fast-Track)"
                className="flex-1 px-3 py-1.5 border rounded-lg text-sm"
              />
              <button
                onClick={async () => {
                  if (!tagText.trim()) return;
                  await candidatesApi.addTag(id!, tagText.trim());
                  setTagText("");
                  refetch();
                  pushToast("Tag added.");
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Internal Recruiter Notes</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(notes as Array<{ id: string; author_name: string; content: string; created_at: string }>)?.map(
                (n) => (
                  <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border text-xs">
                    <p className="font-semibold text-slate-800">{n.author_name}</p>
                    <p className="text-slate-700 mt-1">{n.content}</p>
                  </div>
                )
              )}
            </div>
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write confidential recruiter note..."
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <button
              onClick={async () => {
                if (!noteText.trim()) return;
                await candidatesApi.addNote(id!, noteText.trim());
                setNoteText("");
                refetchNotes();
                pushToast("Internal note saved.");
              }}
              className="w-full py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              Add Note
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
};

export const AIMatchingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const [selectedJob, setSelectedJob] = useState(searchParams.get("job") || "");
  const [overrideTarget, setOverrideTarget] = useState<string | null>(null);
  const [overrideScore, setOverrideScore] = useState("85");
  const [overrideReason, setOverrideReason] = useState("");

  const { data: jobs } = useQuery({
    queryKey: ["matching-jobs"],
    queryFn: () => jobsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });

  const activeJobId = selectedJob || jobs?.[0]?.id || "";

  const { data: matches, isLoading, refetch } = useQuery({
    queryKey: ["job-matches", activeJobId],
    queryFn: () => matchingApi.jobCandidates(activeJobId).then((r) => r.data),
    enabled: !!activeJobId,
  });

  const rankMutation = useMutation({
    mutationFn: () => matchingApi.rankJob(activeJobId),
    onSuccess: () => {
      refetch();
      pushToast("AI matching ranking completed.");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-accent-600" /> Explainable AI Candidate Matching
          </h1>
          <p className="text-sm text-slate-500">
            Decision-support scoring only — never auto-rejects candidates; human overrides are audited.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={activeJobId}
            onChange={(e) => setSelectedJob(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
          >
            {jobs?.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          <button
            disabled={!activeJobId || rankMutation.isPending}
            onClick={() => rankMutation.mutate()}
            className="px-4 py-2 rounded-lg bg-accent-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50"
          >
            {rankMutation.isPending ? "Computing..." : "Run AI Ranking"}
          </button>
        </div>
      </div>

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !matches?.length ? (
        <EmptyState
          title="No AI match records yet"
          description="Click 'Run AI Ranking' to evaluate applicants and talent-pool candidates against this job."
        />
      ) : (
        <div className="space-y-4">
          {matches.map((m) => (
            <Card key={m.id} className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <Link
                    to={`/app/candidates/${m.candidate}`}
                    className="text-lg font-bold text-slate-900 hover:text-brand-600"
                  >
                    {m.candidate_name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {m.candidate_email} · {m.candidate_experience_years} yrs exp · Model: {m.model_version_name}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-accent-600">
                      {Number(m.effective_score).toFixed(1)}%
                    </span>
                    {m.overridden_score && (
                      <p className="text-[11px] text-amber-700">
                        Overridden (AI: {Number(m.overall_score).toFixed(1)}%)
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setOverrideTarget(m.id);
                      setOverrideScore(String(m.effective_score));
                      setOverrideReason(m.override_reason || "");
                    }}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-slate-50"
                  >
                    Override Score
                  </button>
                </div>
              </div>

              {/* Component Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {[
                  ["Required Skills", m.required_skill_score],
                  ["Preferred Skills", m.preferred_skill_score],
                  ["Semantic Fit", m.semantic_score],
                  ["Experience", m.experience_score],
                  ["Education", m.education_score],
                ].map(([label, val]) => (
                  <div key={label} className="p-2.5 rounded-lg bg-slate-50 border">
                    <p className="text-slate-500">{label}</p>
                    <p className="font-bold text-slate-900 mt-0.5">{Number(val).toFixed(0)}%</p>
                  </div>
                ))}
              </div>

              <div className="text-xs space-y-2">
                <p className="text-slate-700 font-medium">{m.ai_summary}</p>
                <p className="text-slate-500">{m.explanation_summary}</p>
                <div className="flex flex-wrap gap-1.5">
                  {m.matching_skills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ✓ {s}
                    </span>
                  ))}
                  {m.missing_required_skills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                      Missing: {s}
                    </span>
                  ))}
                </div>
                {m.suggested_interview_questions.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="font-semibold text-slate-800 mb-1">AI-Suggested Interview Questions:</p>
                    <ul className="list-disc pl-5 space-y-1 text-slate-600">
                      {m.suggested_interview_questions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {overrideTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Override AI Match Score</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Score (0–100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={overrideScore}
                onChange={(e) => setOverrideScore(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mandatory Justification</label>
              <textarea
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Explain why you are adjusting this AI recommendation..."
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setOverrideTarget(null)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await matchingApi.overrideMatch(overrideTarget, {
                      overridden_score: Number(overrideScore),
                      override_reason: overrideReason,
                    });
                    setOverrideTarget(null);
                    refetch();
                    pushToast("Override recorded in audit log.");
                  } catch (err) {
                    pushToast(getApiErrorMessage(err), "error");
                  }
                }}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
              >
                Save Override
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
