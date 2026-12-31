import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Calendar, Compass, Plus, Share2, Star, Trash2, UserCheck, Users } from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { AnimatedCard, PageTransition } from "../../components/motion/MotionPrimitives";
import { Card, EmptyState, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { MEMBER_ROLE_CODES } from "../../types";

function toLocalDT(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const DiscoverPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"companies" | "communities" | "events" | "referrals">("companies");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", pros: "", cons: "" });
  const [newGroup, setNewGroup] = useState({ name: "", description: "", category: "Engineering" });
  const [referral, setReferral] = useState({ job: "", candidate_name: "", candidate_email: "", note: "" });

  const isEventCreator = Boolean(user && ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER"].includes(user.role_code));
  const isStudentOrCandidate = Boolean(user && MEMBER_ROLE_CODES.includes(user.role_code));

  const defaultEventWindow = React.useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() + 2);
    start.setHours(15, 0, 0, 0);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    return { start: toLocalDT(start), end: toLocalDT(end) };
  }, []);
  const [newEvent, setNewEvent] = useState({
    title: "",
    event_type: "WORKSHOP",
    location: "Online Webinar",
    starts_at: defaultEventWindow.start,
    ends_at: defaultEventWindow.end,
    meeting_link: "",
    max_attendees: "",
    description: "",
  });
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [attendeesByEvent, setAttendeesByEvent] = useState<Record<string, any[]>>({});
  const [expandedAttendeesId, setExpandedAttendeesId] = useState<string | null>(null);

  const { data: companiesRaw, isLoading: compLoading } = useQuery({
    queryKey: ["discover-companies"],
    queryFn: () => nexoraApi.discoverCompanies().then((r) => r.data.results),
  });

  const companies = React.useMemo(() => {
    const seen = new Map<string, any>();
    (companiesRaw || []).forEach((c: any) => {
      const key = String(c.name || c.id).trim().toLowerCase();
      if (!seen.has(key) || (c.is_verified && !seen.get(key).is_verified)) {
        seen.set(key, c);
      }
    });
    return Array.from(seen.values());
  }, [companiesRaw]);

  const { data: reviews, refetch: refetchReviews } = useQuery({
    queryKey: ["company-reviews", selectedSlug],
    queryFn: () => nexoraApi.companyReviews(selectedSlug!).then((r) => r.data),
    enabled: !!selectedSlug,
  });

  const { data: salaryInsights } = useQuery({
    queryKey: ["company-salary", selectedSlug],
    queryFn: () => nexoraApi.companySalaryInsights(selectedSlug!).then((r) => r.data),
    enabled: !!selectedSlug,
  });

  const { data: groupsRaw } = useQuery({
    queryKey: ["community-groups"],
    queryFn: () => nexoraApi.groups().then((r) => r.data.results),
  });

  const groups = React.useMemo(() => {
    const seen = new Map<string, any>();
    (groupsRaw || []).forEach((g: any) => {
      const key = String(g.name || g.id).trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, g);
    });
    return Array.from(seen.values());
  }, [groupsRaw]);

  const { data: eventsRaw } = useQuery({
    queryKey: ["career-events"],
    queryFn: () => nexoraApi.events().then((r) => r.data.results),
  });

  const events = React.useMemo(() => {
    const seen = new Map<string, any>();
    (eventsRaw || []).forEach((ev: any) => {
      const key = String(ev.title || ev.id).trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, ev);
    });
    return Array.from(seen.values());
  }, [eventsRaw]);

  const { data: publicJobs } = useQuery({
    queryKey: ["public-jobs-for-referral"],
    queryFn: () => jobsApi.publicList({ page_size: "50" }).then((r) => r.data.results),
  });

  const { data: referrals, refetch: refetchReferrals } = useQuery({
    queryKey: ["job-referrals"],
    queryFn: () => nexoraApi.referrals().then((r) => r.data.results),
  });

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Compass className="h-6 w-6 text-brand-600" /> Discover NEXORA
          </h1>
          <p className="text-sm text-slate-500">
            Explore verified companies, transparent salary insights, communities, events, and referrals
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["companies", "Companies"],
              ["communities", "Communities"],
              ["events", "Career Events"],
              ["referrals", "Referral Network"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                tab === k ? "bg-brand-600 text-white" : "bg-white border text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "companies" && (
        <div className="space-y-6">
          {compLoading ? (
            <SkeletonBlock className="h-48" />
          ) : !companies?.length ? (
            <EmptyState title="No companies listed" description="Companies will appear here once registered." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {companies.map((c: any) => (
                <AnimatedCard key={c.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-brand-600" />
                        <h3 className="font-bold text-slate-900">{c.name}</h3>
                        {c.is_verified && <StatusBadge status="APPROVED" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {c.industry} · {c.location} · {c.company_size}
                      </p>
                    </div>
                    {c.average_rating && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" /> {c.average_rating}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 line-clamp-2">{c.description}</p>
                  {c.benefits?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {c.benefits.slice(0, 4).map((b: string) => (
                        <span key={b} className="px-2 py-0.5 rounded bg-slate-100 text-xs">
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => setSelectedSlug(c.slug)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                    >
                      Reviews & Salary Insights
                    </button>
                    <button
                      onClick={async () => {
                        await nexoraApi.followCompany(c.id);
                        pushToast(`Following ${c.name}`);
                      }}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                    >
                      Follow
                    </button>
                  </div>
                </AnimatedCard>
              ))}
            </div>
          )}

          {selectedSlug && (
            <Card className="p-6 space-y-4 border-brand-200">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Company Insights & Reviews ({selectedSlug})
                </h2>
                <button onClick={() => setSelectedSlug(null)} className="text-xs text-slate-500">
                  Close
                </button>
              </div>
              {salaryInsights && (
                <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-sm">
                  <p className="font-semibold text-teal-900">
                    Salary Insights (Sample Size: {salaryInsights.sample_size})
                  </p>
                  <p className="text-xs text-teal-800 mt-1">
                    Avg Range:{" "}
                    {salaryInsights.average_min_salary
                      ? `${salaryInsights.average_min_salary.toLocaleString()} – ${salaryInsights.average_max_salary.toLocaleString()}`
                      : "Insufficient data"}{" "}
                    · {salaryInsights.source}
                  </p>
                  <p className="text-[11px] text-teal-700 mt-1">{salaryInsights.disclaimer}</p>
                </div>
              )}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Verified & Community Reviews</h3>
                  {!reviews?.length ? (
                    <p className="text-xs text-slate-500">No reviews yet.</p>
                  ) : (
                    reviews.map((r: any) => (
                      <div key={r.id} className="p-3 rounded-lg bg-slate-50 border text-xs space-y-1">
                        <div className="flex justify-between">
                          <strong>{r.title}</strong>
                          <span>{r.rating}/5 ★</span>
                        </div>
                        <p className="text-slate-600">Pros: {r.pros}</p>
                        {r.cons && <p className="text-slate-600">Cons: {r.cons}</p>}
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Submit a Review</h3>
                  <input
                    placeholder="Headline"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                    className="w-full px-3 py-1.5 border rounded-lg text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    placeholder="Pros"
                    value={reviewForm.pros}
                    onChange={(e) => setReviewForm({ ...reviewForm, pros: e.target.value })}
                    className="w-full px-3 py-1.5 border rounded-lg text-xs"
                  />
                  <button
                    onClick={async () => {
                      try {
                        await nexoraApi.submitCompanyReview(selectedSlug, reviewForm);
                        setReviewForm({ rating: 5, title: "", pros: "", cons: "" });
                        refetchReviews();
                        pushToast("Review submitted.");
                      } catch (err) {
                        pushToast(getApiErrorMessage(err), "error");
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                  >
                    Submit Review
                  </button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "communities" && (
        <div className="space-y-6">
          <Card className="p-5 grid sm:grid-cols-4 gap-3">
            <input
              placeholder="Community name"
              value={newGroup.name}
              onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              placeholder="Category"
              value={newGroup.category}
              onChange={(e) => setNewGroup({ ...newGroup, category: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              placeholder="Description"
              value={newGroup.description}
              onChange={(e) => setNewGroup({ ...newGroup, description: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <button
              onClick={async () => {
                if (!newGroup.name.trim()) return;
                await nexoraApi.createGroup(newGroup);
                setNewGroup({ name: "", description: "", category: "Engineering" });
                qc.invalidateQueries({ queryKey: ["community-groups"] });
                pushToast("Community created.");
              }}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
            >
              Create Community
            </button>
          </Card>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups?.map((g: any) => (
              <AnimatedCard key={g.id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-accent-600">{g.category}</span>
                  <h3 className="font-bold text-slate-900 mt-1">{g.name}</h3>
                  <p className="text-xs text-slate-600 mt-1">{g.description}</p>
                  <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {g.member_count} members
                  </p>
                </div>
                <button
                  onClick={async () => {
                    if (g.is_member) await nexoraApi.leaveGroup(g.id);
                    else await nexoraApi.joinGroup(g.id);
                    qc.invalidateQueries({ queryKey: ["community-groups"] });
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold ${
                    g.is_member ? "border text-slate-700" : "bg-brand-600 text-white"
                  }`}
                >
                  {g.is_member ? "Leave Group" : "Join Community"}
                </button>
              </AnimatedCard>
            ))}
          </div>
        </div>
      )}

      {tab === "events" && (
        <div className="space-y-6">
          {isEventCreator && (
            <Card className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="h-4 w-4 text-brand-600" /> Host Career Event
                  </h2>
                  <p className="text-xs text-slate-500">
                    Create workshops, webinars, or campus career fairs for students and candidates to apply.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  placeholder="Event Title (e.g. Campus ML Career Fair)"
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 border rounded-lg text-sm"
                />
                <select
                  value={newEvent.event_type}
                  onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value })}
                  aria-label="Event Type"
                  className="px-3 py-2 border rounded-lg text-sm bg-white"
                >
                  <option value="WORKSHOP">Workshop</option>
                  <option value="WEBINAR">Webinar</option>
                  <option value="CAREER_FAIR">Career Fair</option>
                  <option value="NETWORKING">Networking Session</option>
                </select>
                <div>
                  <label className="text-xs text-slate-600 block mb-1">Starts At</label>
                  <input
                    type="datetime-local"
                    value={newEvent.starts_at}
                    onChange={(e) => {
                      const val = e.target.value;
                      let nextEnd = newEvent.ends_at;
                      const ps = new Date(val);
                      const pe = new Date(newEvent.ends_at);
                      if (!Number.isNaN(ps.getTime()) && (!newEvent.ends_at || Number.isNaN(pe.getTime()) || pe <= ps)) {
                        nextEnd = toLocalDT(new Date(ps.getTime() + 2 * 60 * 60 * 1000));
                      }
                      setNewEvent({ ...newEvent, starts_at: val, ends_at: nextEnd });
                    }}
                    aria-label="Event Starts At"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600 block mb-1">Ends At</label>
                  <input
                    type="datetime-local"
                    value={newEvent.ends_at}
                    onChange={(e) => setNewEvent({ ...newEvent, ends_at: e.target.value })}
                    aria-label="Event Ends At"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600 block mb-1">Location</label>
                  <input
                    placeholder="Location / Online"
                    value={newEvent.location}
                    onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <input
                  placeholder="Meeting / Registration URL (optional)"
                  value={newEvent.meeting_link}
                  onChange={(e) => setNewEvent({ ...newEvent, meeting_link: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Max Seats (optional)"
                  value={newEvent.max_attendees}
                  onChange={(e) => setNewEvent({ ...newEvent, max_attendees: e.target.value })}
                  className="px-3 py-2 border rounded-lg text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Event agenda, eligibility, and key takeaways for students & candidates..."
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  className="sm:col-span-3 px-3 py-2 border rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={creatingEvent}
                  onClick={async () => {
                    if (!newEvent.title.trim()) {
                      pushToast("Please enter an event title.", "error");
                      return;
                    }
                    const s = new Date(newEvent.starts_at);
                    const e = new Date(newEvent.ends_at);
                    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
                      pushToast("Please select a valid start and end date/time (end after start).", "error");
                      return;
                    }
                    setCreatingEvent(true);
                    try {
                      await nexoraApi.createEvent({
                        title: newEvent.title.trim(),
                        event_type: newEvent.event_type,
                        location: newEvent.location.trim() || "Online",
                        starts_at: s.toISOString(),
                        ends_at: e.toISOString(),
                        meeting_link: newEvent.meeting_link.trim(),
                        max_attendees: newEvent.max_attendees ? Number(newEvent.max_attendees) : null,
                        description: newEvent.description.trim(),
                      });
                      setNewEvent({
                        title: "",
                        event_type: "WORKSHOP",
                        location: "Online Webinar",
                        starts_at: defaultEventWindow.start,
                        ends_at: defaultEventWindow.end,
                        meeting_link: "",
                        max_attendees: "",
                        description: "",
                      });
                      await qc.invalidateQueries({ queryKey: ["career-events"] });
                      pushToast("Career event published!");
                    } catch (err) {
                      pushToast(getApiErrorMessage(err, "Unable to create event."), "error");
                    } finally {
                      setCreatingEvent(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
                >
                  {creatingEvent ? "Publishing..." : "Create Event"}
                </button>
              </div>
            </Card>
          )}

          {!events?.length ? (
            <EmptyState
              title="No career events scheduled yet"
              description={
                isEventCreator
                  ? "Use the form above to publish a workshop, webinar, or career fair."
                  : "Check back soon for upcoming career fairs and workshops hosted by hiring teams."
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {events.map((ev: any) => {
                const isOpenAttendees = expandedAttendeesId === ev.id;
                const attendeeList = attendeesByEvent[ev.id] || [];
                const canManage = Boolean(ev.can_manage);
                return (
                  <AnimatedCard key={ev.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                          {ev.event_type}
                        </span>
                        {ev.company_name && (
                          <span className="text-[11px] font-medium text-slate-500">
                            {ev.company_name}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {ev.attendee_count} registered{ev.max_attendees ? ` / ${ev.max_attendees}` : ""}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900">{ev.title}</h3>
                    {ev.description && <p className="text-xs text-slate-600">{ev.description}</p>}
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      {new Date(ev.starts_at).toLocaleString()} · {ev.location}
                    </p>
                    {ev.host_name && (
                      <p className="text-[11px] text-slate-400">Hosted by {ev.host_name}</p>
                    )}

                    {isStudentOrCandidate && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              if (ev.is_registered) await nexoraApi.unregisterEvent(ev.id);
                              else await nexoraApi.registerEvent(ev.id);
                              await qc.invalidateQueries({ queryKey: ["career-events"] });
                              pushToast(ev.is_registered ? "Application withdrawn." : "Applied to career event!");
                            } catch (err) {
                              pushToast(getApiErrorMessage(err), "error");
                            }
                          }}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                            ev.is_registered ? "border text-slate-700 hover:bg-slate-50" : "bg-accent-600 text-white hover:bg-accent-700"
                          }`}
                        >
                          {ev.is_registered ? "Applied · Cancel" : "Apply / Register Now"}
                        </button>
                        {ev.is_registered && ev.meeting_link && (
                          <a
                            href={ev.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-brand-600 hover:underline"
                          >
                            Join Event Link →
                          </a>
                        )}
                      </div>
                    )}

                    {isEventCreator && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (isOpenAttendees) {
                                    setExpandedAttendeesId(null);
                                    return;
                                  }
                                  try {
                                    const res = await nexoraApi.eventAttendees(ev.id);
                                    setAttendeesByEvent((prev) => ({ ...prev, [ev.id]: res.data }));
                                    setExpandedAttendeesId(ev.id);
                                  } catch (err) {
                                    pushToast(getApiErrorMessage(err, "Unable to load applicants."), "error");
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {isOpenAttendees ? "Hide Applicants" : `View Applicants (${ev.attendee_count})`}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await nexoraApi.deleteEvent(ev.id);
                                    await qc.invalidateQueries({ queryKey: ["career-events"] });
                                    pushToast("Event deleted.");
                                  } catch (err) {
                                    pushToast(getApiErrorMessage(err, "Unable to delete event."), "error");
                                  }
                                }}
                                aria-label={`Delete ${ev.title}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </>
                          )}
                        </div>

                        {isOpenAttendees && (
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                            <p className="font-bold text-slate-700">Registered Students &amp; Candidates</p>
                            {!attendeeList.length ? (
                              <p className="text-slate-500">No students or candidates have applied yet.</p>
                            ) : (
                              attendeeList.map((att: any) => (
                                <div key={att.id} className="flex items-center justify-between py-1 border-b border-slate-200/70 last:border-b-0">
                                  <div>
                                    <span className="font-semibold text-slate-900">{att.full_name}</span>
                                    <span className="text-slate-500 ml-2">{att.email}</span>
                                  </div>
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                    {att.role_code}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </AnimatedCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "referrals" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Share2 className="h-4 w-4 text-brand-600" /> Refer a Candidate
            </h2>
            <select
              value={referral.job}
              onChange={(e) => setReferral({ ...referral, job: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">Select Job Opening...</option>
              {publicJobs?.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company_name}
                </option>
              ))}
            </select>
            <input
              placeholder="Candidate Full Name"
              value={referral.candidate_name}
              onChange={(e) => setReferral({ ...referral, candidate_name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <input
              type="email"
              placeholder="Candidate Email"
              value={referral.candidate_email}
              onChange={(e) => setReferral({ ...referral, candidate_email: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <textarea
              rows={2}
              placeholder="Why are you recommending this candidate?"
              value={referral.note}
              onChange={(e) => setReferral({ ...referral, note: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <button
              onClick={async () => {
                try {
                  await nexoraApi.createReferral(referral);
                  setReferral({ job: "", candidate_name: "", candidate_email: "", note: "" });
                  refetchReferrals();
                  pushToast("Referral submitted.");
                } catch (err) {
                  pushToast(getApiErrorMessage(err), "error");
                }
              }}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
            >
              Submit Referral
            </button>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Your Referrals</h2>
            {!referrals?.length ? (
              <p className="text-xs text-slate-500">No referrals submitted yet.</p>
            ) : (
              referrals.map((r: any) => (
                <div key={r.id} className="p-3 rounded-lg bg-slate-50 border flex justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {r.candidate_name} ({r.candidate_email})
                    </p>
                    <p className="text-slate-500">
                      {r.job_title} · {r.company_name}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))
            )}
          </Card>
        </div>
      )}
    </PageTransition>
  );
};
