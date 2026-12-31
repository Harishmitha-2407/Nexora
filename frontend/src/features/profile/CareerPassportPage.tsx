import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  Award,
  Briefcase,
  Camera,
  Check,
  Copy,
  Download,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  MessageSquare,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { candidatesApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { CountUpNumber, PageTransition } from "../../components/motion/MotionPrimitives";
import {
  FRAME_PRESETS,
  ProfilePhotoStudioModal,
  type FrameKey,
} from "../../components/profile/ProfilePhotoStudioModal";
import { LinkedInPostCard, LinkedInPostComposer } from "../../components/social/LinkedInSocial";
import { Button, Card, EmptyState, SkeletonBlock, SkillBadge } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { MEMBER_ROLE_CODES } from "../../types";

export const CareerPassportPage: React.FC = () => {
  const { userId } = useParams();
  const { user } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const targetId = userId || user?.id;
  const isSelf = !userId || userId === user?.id;

  const { data: passport, isLoading, error } = useQuery({
    queryKey: ["member-passport", targetId],
    queryFn: () => nexoraApi.memberPassport(targetId!).then((r) => r.data),
    enabled: !!targetId,
  });

  const [activityFilter, setActivityFilter] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<"portrait" | "cover">("portrait");

  // Inline editing states for every section
  const [editingIntro, setEditingIntro] = useState(false);
  const [introForm, setIntroForm] = useState({
    full_name: "",
    headline: "",
    location: "",
    total_experience_years: "0",
    linkedin_url: "",
    github_url: "",
    portfolio_url: "",
  });

  const [editingAbout, setEditingAbout] = useState(false);
  const [aboutForm, setAboutForm] = useState({ summary: "", career_objective: "" });

  const [editingSkills, setEditingSkills] = useState(false);
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillLevel, setNewSkillLevel] = useState("INTERMEDIATE");

  const [showExpForm, setShowExpForm] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expForm, setExpForm] = useState({
    job_title: "",
    company_name: "",
    employment_type: "FULL_TIME",
    location: "",
    start_date: "",
    end_date: "",
    is_current: false,
    description: "",
  });

  const [showProjForm, setShowProjForm] = useState(false);
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projForm, setProjForm] = useState({
    title: "",
    description: "",
    technologies: "",
    github_url: "",
    live_demo_url: "",
  });

  const [showEduForm, setShowEduForm] = useState(false);
  const [editingEduId, setEditingEduId] = useState<string | null>(null);
  const [eduForm, setEduForm] = useState({
    institution: "",
    degree: "",
    field_of_study: "",
    grade: "",
  });

  const [showCertForm, setShowCertForm] = useState(false);
  const [certForm, setCertForm] = useState({
    name: "",
    issuing_organization: "",
    credential_url: "",
  });

  const [editingHighlights, setEditingHighlights] = useState(false);
  const [highlightsForm, setHighlightsForm] = useState({
    languages: "",
    awards: "",
    publications: "",
  });

  const [savingSection, setSavingSection] = useState(false);

  const refreshPassport = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["member-passport", targetId] }),
      qc.invalidateQueries({ queryKey: ["candidate-me"] }),
      qc.invalidateQueries({ queryKey: ["auth-me"] }),
    ]);
  };

  useEffect(() => {
    if (!passport) return;
    setIntroForm({
      full_name: passport.full_name || "",
      headline: passport.headline || "",
      location: passport.location || "",
      total_experience_years: String(passport.total_experience_years ?? "0"),
      linkedin_url: passport.linkedin_url || "",
      github_url: passport.github_url || "",
      portfolio_url: passport.portfolio_url || "",
    });
    setAboutForm({
      summary: passport.summary || "",
      career_objective: passport.career_objective || "",
    });
    setHighlightsForm({
      languages: (passport.languages || []).join(", "),
      awards: (passport.awards || []).join(", "),
      publications: (passport.publications || []).join(", "),
    });
  }, [passport]);

  useEffect(() => {
    setPhotoUrl(null);
    setCoverUrl(null);
    if (targetId && passport?.has_photo) {
      nexoraApi
        .memberPhotoBlob(targetId)
        .then((r) => setPhotoUrl(URL.createObjectURL(r.data)))
        .catch(() => {});
    }
    if (targetId && passport?.has_cover) {
      nexoraApi
        .memberCoverBlob(targetId)
        .then((r) => setCoverUrl(URL.createObjectURL(r.data)))
        .catch(() => {});
    }
  }, [targetId, passport?.has_cover, passport?.has_photo]);

  const { data: profilePosts, isLoading: postsLoading } = useQuery({
    queryKey: ["profile-posts", targetId, activityFilter],
    queryFn: () =>
      nexoraApi
        .feed({
          author: targetId!,
          ...(activityFilter ? { post_type: activityFilter } : {}),
        })
        .then((r) => r.data.results),
    enabled: !!targetId,
  });

  const { data: privacy } = useQuery({
    queryKey: ["profile-privacy"],
    queryFn: () => nexoraApi.profilePrivacy().then((r) => r.data),
    enabled: isSelf,
  });

  const [privacyForm, setPrivacyForm] = useState({
    profile_visibility: "PUBLIC",
    show_email: false,
    allow_recruiter_discovery: true,
    track_profile_views: true,
  });

  useEffect(() => {
    if (privacy) {
      setPrivacyForm({
        profile_visibility: privacy.profile_visibility,
        show_email: privacy.show_email,
        allow_recruiter_discovery: privacy.allow_recruiter_discovery,
        track_profile_views: privacy.track_profile_views,
      });
    }
  }, [privacy]);

  if (isLoading) return <SkeletonBlock className="h-72" />;
  if (error || !passport) {
    return (
      <Card className="p-8 text-center text-sm text-rose-600">
        {getApiErrorMessage(error, "Unable to view this Career Passport.")}
      </Card>
    );
  }

  const frameKey: FrameKey =
    passport.profile_frame && passport.profile_frame in FRAME_PRESETS
      ? (passport.profile_frame as FrameKey)
      : "NONE";
  const framePreset = FRAME_PRESETS[frameKey];
  const displayTagline = passport.profile_tagline || framePreset.defaultTagline;
  const isMemberSelf = isSelf && user && MEMBER_ROLE_CODES.includes(user.role_code);

  const handleSaveIntro = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection(true);
    try {
      await nexoraApi.updateMyPassport({
        ...introForm,
        total_experience_years: Number(introForm.total_experience_years || 0),
      });
      await refreshPassport();
      setEditingIntro(false);
      pushToast("Profile intro updated!");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to update intro."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection(true);
    try {
      await nexoraApi.updateMyPassport(aboutForm);
      await refreshPassport();
      setEditingAbout(false);
      pushToast("About & Objective saved!");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save About section."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const saveSkillList = async (items: Array<{ name: string; proficiency_level: string }>) => {
    setSavingSection(true);
    try {
      await nexoraApi.updateMyPassport({ skill_items: items });
      await refreshPassport();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to update skills."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newSkillName.trim();
    if (!raw) return;
    const current = (passport.skills || []).map((s: any) => ({
      name: s.canonical_name || s.name,
      proficiency_level: s.proficiency_level || "INTERMEDIATE",
    }));
    const existingSet = new Set(current.map((s: any) => s.name.toLowerCase()));
    const additions = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !existingSet.has(s.toLowerCase()))
      .map((name) => ({ name, proficiency_level: newSkillLevel }));
    if (!additions.length) {
      pushToast("Skill is already listed.");
      return;
    }
    await saveSkillList([...current, ...additions]);
    setNewSkillName("");
    pushToast("Skill(s) added!");
  };

  const handleRemoveSkill = async (skillName: string) => {
    const remaining = (passport.skills || [])
      .filter((s: any) => (s.canonical_name || s.name).toLowerCase() !== skillName.toLowerCase())
      .map((s: any) => ({
        name: s.canonical_name || s.name,
        proficiency_level: s.proficiency_level || "INTERMEDIATE",
      }));
    await saveSkillList(remaining);
    pushToast(`Removed ${skillName}.`);
  };

  const handleSaveExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm.job_title.trim() || !expForm.company_name.trim()) return;
    setSavingSection(true);
    try {
      const payload = {
        ...expForm,
        start_date: expForm.start_date || null,
        end_date: expForm.is_current ? null : expForm.end_date || null,
      };
      if (editingExpId) {
        await nexoraApi.updatePassportExperience(editingExpId, payload);
        pushToast("Experience updated!");
      } else {
        await nexoraApi.addPassportExperience(payload);
        pushToast("Experience added!");
      }
      setShowExpForm(false);
      setEditingExpId(null);
      setExpForm({
        job_title: "",
        company_name: "",
        employment_type: "FULL_TIME",
        location: "",
        start_date: "",
        end_date: "",
        is_current: false,
        description: "",
      });
      await refreshPassport();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save experience."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projForm.title.trim()) return;
    setSavingSection(true);
    try {
      const payload = {
        title: projForm.title.trim(),
        description: projForm.description,
        technologies: projForm.technologies
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        github_url: projForm.github_url,
        live_demo_url: projForm.live_demo_url,
      };
      if (editingProjId) {
        await nexoraApi.updatePassportProject(editingProjId, payload);
        pushToast("Project updated!");
      } else {
        await nexoraApi.addPassportProject(payload);
        pushToast("Project added!");
      }
      setShowProjForm(false);
      setEditingProjId(null);
      setProjForm({ title: "", description: "", technologies: "", github_url: "", live_demo_url: "" });
      await refreshPassport();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save project."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eduForm.institution.trim() || !eduForm.degree.trim()) return;
    setSavingSection(true);
    try {
      if (editingEduId) {
        await nexoraApi.updatePassportEducation(editingEduId, eduForm);
        pushToast("Education updated!");
      } else {
        await nexoraApi.addPassportEducation(eduForm);
        pushToast("Education added!");
      }
      setShowEduForm(false);
      setEditingEduId(null);
      setEduForm({ institution: "", degree: "", field_of_study: "", grade: "" });
      await refreshPassport();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save education."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveCertification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certForm.name.trim()) return;
    setSavingSection(true);
    try {
      await nexoraApi.addPassportCertification(certForm);
      setShowCertForm(false);
      setCertForm({ name: "", issuing_organization: "", credential_url: "" });
      await refreshPassport();
      pushToast("Certification added!");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save certification."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveHighlights = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection(true);
    try {
      const splitList = (s: string) =>
        s
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
      await nexoraApi.updateMyPassport({
        languages: splitList(highlightsForm.languages),
        awards: splitList(highlightsForm.awards),
        publications: splitList(highlightsForm.publications),
      });
      await refreshPassport();
      setEditingHighlights(false);
      pushToast("Highlights & Languages saved!");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to save highlights."), "error");
    } finally {
      setSavingSection(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <Card className="overflow-hidden">
        <div
          className="h-36 bg-gradient-to-r from-navy-950 via-indigo-900 to-navy-800 bg-cover bg-center relative"
          style={coverUrl ? { backgroundImage: `url(${coverUrl})` } : undefined}
        >
          {isSelf && (
            <button
              type="button"
              onClick={() => {
                setStudioTab("cover");
                setStudioOpen(true);
              }}
              className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-950/75 text-white text-xs font-semibold hover:bg-navy-950 border border-white/15 backdrop-blur-sm transition"
            >
              <ImageIcon className="h-3.5 w-3.5 text-gold-300" /> Customize Banner
            </button>
          )}
        </div>
        <div className="px-6 pb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
            <div className="-mt-12 relative z-10 h-24 w-24 rounded-2xl bg-white dark:bg-charcoal border-4 border-white dark:border-charcoal shadow-md overflow-hidden flex items-center justify-center text-2xl font-bold text-indigo-600 shrink-0 group">
              {photoUrl ? (
                <img src={photoUrl} alt={passport.full_name} className="h-full w-full object-cover" />
              ) : (
                String(passport.full_name || "NX").slice(0, 2).toUpperCase()
              )}
              {isSelf && (
                <button
                  type="button"
                  onClick={() => {
                    setStudioTab("portrait");
                    setStudioOpen(true);
                  }}
                  title="Open Portrait & Tagline Studio"
                  aria-label="Edit profile photo"
                  className="absolute bottom-1 right-1 p-1.5 rounded-lg bg-navy-950/85 text-gold-300 hover:bg-navy-900 shadow border border-white/20 transition"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="min-w-0 pt-1 sm:pt-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white truncate">{passport.full_name}</h1>
                {frameKey !== "NONE" && displayTagline && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${framePreset.pillCls}`}
                  >
                    {displayTagline}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 truncate">
                {passport.headline || passport.role_code}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {passport.location || "Global"} · {passport.total_experience_years} yrs exp
                {passport.open_to_work ? " · Open to Work" : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 sm:pt-3 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/u/${targetId}`);
                pushToast("Profile link copied!");
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy Link
            </Button>
            {isSelf && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingIntro((v) => !v)}
                >
                  <Pencil className="h-3.5 w-3.5 text-indigo-600" /> {editingIntro ? "Close Intro" : "Edit Intro"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStudioTab("portrait");
                    setStudioOpen(true);
                  }}
                >
                  <Camera className="h-3.5 w-3.5 text-indigo-600" /> Photo & Tagline Studio
                </Button>
                {isMemberSelf && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        const resp = await candidatesApi.summaryPdf();
                        const url = URL.createObjectURL(resp.data);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${passport.full_name.replace(/\s+/g, "_")}_Career_Passport.pdf`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                    <Link to="/candidate/profile">
                      <Button variant="gold" size="sm">Full Builder</Button>
                    </Link>
                  </>
                )}
              </>
            )}
            {!isSelf && (
              <Button
                size="sm"
                onClick={async () => {
                  await nexoraApi.sendConnection(targetId!);
                  pushToast("Connection request sent.");
                }}
              >
                Connect
              </Button>
            )}
          </div>
        </div>

        {/* Inline Edit Intro Drawer */}
        {isSelf && editingIntro && (
          <form
            onSubmit={handleSaveIntro}
            className="mx-6 mb-6 p-4 rounded-xl bg-slate-50 dark:bg-navy-900/70 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-gold-300">
              Edit Profile Intro & Social Links
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <input
                value={introForm.full_name}
                onChange={(e) => setIntroForm({ ...introForm, full_name: e.target.value })}
                placeholder="Full Name"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                required
              />
              <input
                value={introForm.headline}
                onChange={(e) => setIntroForm({ ...introForm, headline: e.target.value })}
                placeholder="Professional Headline (e.g. Full-Stack Engineer)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
              />
              <input
                value={introForm.location}
                onChange={(e) => setIntroForm({ ...introForm, location: e.target.value })}
                placeholder="Location (e.g. Bengaluru, India)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
              />
              <input
                type="number"
                step="0.5"
                min="0"
                value={introForm.total_experience_years}
                onChange={(e) => setIntroForm({ ...introForm, total_experience_years: e.target.value })}
                placeholder="Years of Experience"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
              />
              <input
                value={introForm.linkedin_url}
                onChange={(e) => setIntroForm({ ...introForm, linkedin_url: e.target.value })}
                placeholder="LinkedIn URL (https://...)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
              />
              <input
                value={introForm.github_url}
                onChange={(e) => setIntroForm({ ...introForm, github_url: e.target.value })}
                placeholder="GitHub URL (https://...)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditingIntro(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={savingSection}>
                <Check className="h-3.5 w-3.5" /> Save Intro
              </Button>
            </div>
          </form>
        )}
      </Card>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* 1. About & Objective (Inline Editable) */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-indigo-600" /> About & Objective
              </h2>
              {isSelf && (
                <button
                  type="button"
                  onClick={() => setEditingAbout((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" /> {editingAbout ? "Cancel" : "Edit About"}
                </button>
              )}
            </div>
            {editingAbout && isSelf ? (
              <form onSubmit={handleSaveAbout} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Professional Summary
                  </label>
                  <textarea
                    rows={3}
                    value={aboutForm.summary}
                    onChange={(e) => setAboutForm({ ...aboutForm, summary: e.target.value })}
                    placeholder="Introduce your background, key strengths, and accomplishments..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Career Objective
                  </label>
                  <textarea
                    rows={2}
                    value={aboutForm.career_objective}
                    onChange={(e) => setAboutForm({ ...aboutForm, career_objective: e.target.value })}
                    placeholder="What roles, teams, or impact are you targeting next?"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setEditingAbout(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={savingSection}>
                    <Check className="h-3.5 w-3.5" /> Save About
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {passport.summary || "No summary added yet. Click Edit About to write your story."}
                </p>
                {passport.career_objective && (
                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <strong>Objective:</strong> {passport.career_objective}
                  </p>
                )}
              </>
            )}
          </Card>

          {/* 2. Skills & Endorsements (Inline Add / Edit / Remove) */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Skills & Endorsements</h2>
              {isSelf && (
                <button
                  type="button"
                  onClick={() => setEditingSkills((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  {editingSkills ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                  {editingSkills ? "Done Editing" : "Edit Skills"}
                </button>
              )}
            </div>

            {isSelf && editingSkills && (
              <form onSubmit={handleAddSkill} className="flex flex-wrap gap-2 p-3 rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200 dark:border-slate-700">
                <input
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="Add skill(s), e.g. Docker, Kubernetes"
                  className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-xs"
                />
                <select
                  value={newSkillLevel}
                  onChange={(e) => setNewSkillLevel(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-xs"
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                  <option value="EXPERT">Expert</option>
                </select>
                <Button type="submit" size="sm" disabled={savingSection || !newSkillName.trim()}>
                  <Plus className="h-3.5 w-3.5" /> Add Skill
                </Button>
              </form>
            )}

            {!passport.skills?.length ? (
              <p className="text-xs text-slate-500">
                No skills listed yet.{isSelf ? " Click Edit Skills above to add your strengths." : ""}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {passport.skills.map((s: any) => {
                  const label = s.canonical_name || s.name;
                  return isSelf ? (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-navy-800 text-xs font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                    >
                      <span>
                        {label}
                        {s.proficiency_level ? ` (${s.proficiency_level})` : ""}
                      </span>
                      {editingSkills && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(label)}
                          className="text-slate-400 hover:text-rose-600"
                          title={`Remove ${label}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ) : (
                    <button
                      key={s.id}
                      onClick={async () => {
                        await nexoraApi.endorseSkill(s.id);
                        pushToast(`Endorsed ${label}!`);
                      }}
                      className="px-3 py-1 rounded-full bg-slate-100 dark:bg-navy-800 hover:bg-indigo-50 text-xs font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                    >
                      {label}
                      {s.proficiency_level ? ` (${s.proficiency_level})` : ""} + Endorse
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 3. Experience & Projects (Inline Add / Edit / Delete) */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-indigo-600" /> Experience & Projects
              </h2>
              {isSelf && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExpId(null);
                      setExpForm({
                        job_title: "",
                        company_name: "",
                        employment_type: "FULL_TIME",
                        location: "",
                        start_date: "",
                        end_date: "",
                        is_current: false,
                        description: "",
                      });
                      setShowExpForm((v) => !v);
                      setShowProjForm(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5 text-indigo-600" /> Add Experience
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProjId(null);
                      setProjForm({ title: "", description: "", technologies: "", github_url: "", live_demo_url: "" });
                      setShowProjForm((v) => !v);
                      setShowExpForm(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5 text-teal-600" /> Add Project
                  </button>
                </div>
              )}
            </div>

            {isSelf && showExpForm && (
              <form
                onSubmit={handleSaveExperience}
                className="p-4 rounded-xl bg-slate-50 dark:bg-navy-900/70 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <p className="text-xs font-bold text-slate-700 dark:text-gold-300">
                  {editingExpId ? "Edit Experience" : "Add Work Experience"}
                </p>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <input
                    value={expForm.job_title}
                    onChange={(e) => setExpForm({ ...expForm, job_title: e.target.value })}
                    placeholder="Job Title (e.g. Backend Engineer) *"
                    required
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={expForm.company_name}
                    onChange={(e) => setExpForm({ ...expForm, company_name: e.target.value })}
                    placeholder="Company Name *"
                    required
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <select
                    value={expForm.employment_type}
                    onChange={(e) => setExpForm({ ...expForm, employment_type: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  >
                    <option value="FULL_TIME">Full-Time</option>
                    <option value="PART_TIME">Part-Time</option>
                    <option value="INTERNSHIP">Internship</option>
                    <option value="CONTRACT">Contract</option>
                  </select>
                  <input
                    value={expForm.location}
                    onChange={(e) => setExpForm({ ...expForm, location: e.target.value })}
                    placeholder="Location (e.g. Remote)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                </div>
                <textarea
                  rows={2}
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  placeholder="Key responsibilities & measurable impact..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setShowExpForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={savingSection}>
                    Save Experience
                  </Button>
                </div>
              </form>
            )}

            {isSelf && showProjForm && (
              <form
                onSubmit={handleSaveProject}
                className="p-4 rounded-xl bg-teal-50/40 dark:bg-navy-900/70 border border-teal-200 dark:border-slate-700 space-y-3"
              >
                <p className="text-xs font-bold text-slate-700 dark:text-gold-300">
                  {editingProjId ? "Edit Project" : "Add Portfolio Project"}
                </p>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <input
                    value={projForm.title}
                    onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                    placeholder="Project Title *"
                    required
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={projForm.technologies}
                    onChange={(e) => setProjForm({ ...projForm, technologies: e.target.value })}
                    placeholder="Tech Stack (comma separated)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={projForm.github_url}
                    onChange={(e) => setProjForm({ ...projForm, github_url: e.target.value })}
                    placeholder="GitHub URL (optional)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={projForm.live_demo_url}
                    onChange={(e) => setProjForm({ ...projForm, live_demo_url: e.target.value })}
                    placeholder="Live Demo URL (optional)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                </div>
                <textarea
                  rows={2}
                  value={projForm.description}
                  onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
                  placeholder="Describe what you built and achieved..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setShowProjForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={savingSection}>
                    Save Project
                  </Button>
                </div>
              </form>
            )}

            {!passport.experience_entries?.length && !passport.projects?.length && (
              <p className="text-xs text-slate-500">
                No experience or projects added yet.{isSelf ? " Click + Add Experience or + Add Project above." : ""}
              </p>
            )}

            {passport.experience_entries?.map((e: any) => (
              <div key={e.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-sm flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {e.job_title} · {e.company_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {e.employment_type || "Full-Time"} · {e.location || "Flexible"}
                  </p>
                  {e.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{e.description}</p>}
                </div>
                {isSelf && (
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExpId(e.id);
                        setExpForm({
                          job_title: e.job_title || "",
                          company_name: e.company_name || "",
                          employment_type: e.employment_type || "FULL_TIME",
                          location: e.location || "",
                          start_date: e.start_date || "",
                          end_date: e.end_date || "",
                          is_current: Boolean(e.is_current),
                          description: e.description || "",
                        });
                        setShowExpForm(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600"
                      title="Edit experience"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await nexoraApi.deletePassportExperience(e.id);
                        await refreshPassport();
                        pushToast("Experience deleted.");
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete experience"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {passport.projects?.map((p: any) => (
              <div key={p.id} className="p-3.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-accent-600" /> {p.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.description}</p>
                  {(p.technologies ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {p.technologies.map((t: string) => (
                        <SkillBadge key={t} label={t} />
                      ))}
                    </div>
                  )}
                </div>
                {isSelf && (
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProjId(p.id);
                        setProjForm({
                          title: p.title || "",
                          description: p.description || "",
                          technologies: (p.technologies || []).join(", "),
                          github_url: p.github_url || "",
                          live_demo_url: p.live_demo_url || "",
                        });
                        setShowProjForm(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600"
                      title="Edit project"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await nexoraApi.deletePassportProject(p.id);
                        await refreshPassport();
                        pushToast("Project deleted.");
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </Card>

          {/* 4. Education & Certifications (Always visible for self + Inline Edit/Add/Delete) */}
          {(isSelf || passport.education_entries?.length > 0 || passport.certifications?.length > 0) && (
            <Card className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-gold-500" /> Education & Certifications
                </h2>
                {isSelf && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEduId(null);
                        setEduForm({ institution: "", degree: "", field_of_study: "", grade: "" });
                        setShowEduForm((v) => !v);
                        setShowCertForm(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5 text-indigo-600" /> Add Education
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCertForm((v) => !v);
                        setShowEduForm(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5 text-gold-600" /> Add Certification
                    </button>
                  </div>
                )}
              </div>

              {isSelf && showEduForm && (
                <form
                  onSubmit={handleSaveEducation}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-navy-900/70 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <input
                      value={eduForm.institution}
                      onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                      placeholder="Institution / University *"
                      required
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                    <input
                      value={eduForm.degree}
                      onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                      placeholder="Degree (e.g. B.E. / B.Tech) *"
                      required
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                    <input
                      value={eduForm.field_of_study}
                      onChange={(e) => setEduForm({ ...eduForm, field_of_study: e.target.value })}
                      placeholder="Field of Study (e.g. Computer Science)"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                    <input
                      value={eduForm.grade}
                      onChange={(e) => setEduForm({ ...eduForm, grade: e.target.value })}
                      placeholder="CGPA / Grade (optional)"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowEduForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={savingSection}>
                      Save Education
                    </Button>
                  </div>
                </form>
              )}

              {isSelf && showCertForm && (
                <form
                  onSubmit={handleSaveCertification}
                  className="p-4 rounded-xl bg-amber-50/40 dark:bg-navy-900/70 border border-gold-200 dark:border-slate-700 space-y-3"
                >
                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <input
                      value={certForm.name}
                      onChange={(e) => setCertForm({ ...certForm, name: e.target.value })}
                      placeholder="Certification Title *"
                      required
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                    <input
                      value={certForm.issuing_organization}
                      onChange={(e) => setCertForm({ ...certForm, issuing_organization: e.target.value })}
                      placeholder="Issuing Organization"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                    <input
                      value={certForm.credential_url}
                      onChange={(e) => setCertForm({ ...certForm, credential_url: e.target.value })}
                      placeholder="Credential URL (optional)"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowCertForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={savingSection}>
                      Save Certification
                    </Button>
                  </div>
                </form>
              )}

              {!passport.education_entries?.length && !passport.certifications?.length && (
                <p className="text-xs text-slate-500">
                  No education or certifications added yet.{isSelf ? " Add your academic credentials above." : ""}
                </p>
              )}

              {passport.education_entries?.map((ed: any) => (
                <div key={ed.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-sm flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {ed.degree} {ed.field_of_study}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ed.institution} {ed.grade ? `· ${ed.grade}` : ""}
                    </p>
                  </div>
                  {isSelf && (
                    <button
                      type="button"
                      onClick={async () => {
                        await nexoraApi.deletePassportEducation(ed.id);
                        await refreshPassport();
                        pushToast("Education deleted.");
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete education"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {passport.certifications?.map((cert: any) => (
                <div key={cert.id} className="p-3 rounded-xl bg-gold-50/50 dark:bg-gold-500/10 border border-gold-200 dark:border-gold-500/30 text-sm flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{cert.name}</p>
                    <p className="text-xs text-slate-500">{cert.issuing_organization}</p>
                  </div>
                  {isSelf && (
                    <button
                      type="button"
                      onClick={async () => {
                        await nexoraApi.deletePassportCertification(cert.id);
                        await refreshPassport();
                        pushToast("Certification deleted.");
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete certification"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </Card>
          )}

          {/* LinkedIn-Style Create a Post & Profile Activity */}
          {isSelf && (
            <LinkedInPostComposer title="Create a Post (Photo, Video, Document, Poll, Job, or Project)" />
          )}

          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-indigo-600" /> Activity & Posts
              </h2>
              <div className="flex flex-wrap gap-1">
                {[
                  ["", "All"],
                  ["IMAGE", "Images"],
                  ["VIDEO", "Videos"],
                  ["DOCUMENT", "Documents"],
                  ["POLL", "Polls"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => setActivityFilter(code)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      activityFilter === code
                        ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950"
                        : "bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {postsLoading ? (
              <SkeletonBlock className="h-36" />
            ) : !profilePosts?.length ? (
              <EmptyState
                title="No posts on this profile yet"
                description={
                  isSelf
                    ? "Create your first LinkedIn-style post above with photos, videos, documents, polls, or project showcases."
                    : "This member has not shared any public posts yet."
                }
              />
            ) : (
              <div className="space-y-4">
                {profilePosts.map((post: any) => (
                  <LinkedInPostCard key={post.id} post={post} />
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {(isSelf || passport.languages?.length > 0 || passport.awards?.length > 0 || passport.publications?.length > 0) && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="h-4 w-4 text-indigo-600" /> Highlights & Languages
                </h2>
                {isSelf && (
                  <button
                    type="button"
                    onClick={() => setEditingHighlights((v) => !v)}
                    className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-600"
                    title="Edit Highlights & Languages"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {isSelf && editingHighlights ? (
                <form onSubmit={handleSaveHighlights} className="space-y-2.5 text-xs">
                  <input
                    value={highlightsForm.languages}
                    onChange={(e) => setHighlightsForm({ ...highlightsForm, languages: e.target.value })}
                    placeholder="Languages (e.g. English, Tamil, Hindi)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={highlightsForm.awards}
                    onChange={(e) => setHighlightsForm({ ...highlightsForm, awards: e.target.value })}
                    placeholder="Awards (comma separated)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <input
                    value={highlightsForm.publications}
                    onChange={(e) => setHighlightsForm({ ...highlightsForm, publications: e.target.value })}
                    placeholder="Publications (comma separated)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setEditingHighlights(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={savingSection}>
                      Save
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  {passport.languages?.length > 0 && (
                    <div className="text-xs">
                      <span className="font-semibold text-slate-500">Languages:</span>{" "}
                      <span className="text-slate-800 dark:text-slate-200">{passport.languages.join(", ")}</span>
                    </div>
                  )}
                  {passport.awards?.length > 0 && (
                    <div className="text-xs">
                      <span className="font-semibold text-slate-500">Awards:</span>{" "}
                      <span className="text-slate-800 dark:text-slate-200">{passport.awards.join(", ")}</span>
                    </div>
                  )}
                  {passport.publications?.length > 0 && (
                    <div className="text-xs">
                      <span className="font-semibold text-slate-500">Publications:</span>{" "}
                      <span className="text-slate-800 dark:text-slate-200">{passport.publications.join(", ")}</span>
                    </div>
                  )}
                  {!passport.languages?.length && !passport.awards?.length && !passport.publications?.length && (
                    <p className="text-xs text-slate-500">Add spoken languages, awards, or publications.</p>
                  )}
                </>
              )}
            </Card>
          )}

          {isSelf && passport.career_readiness && (
            <Card className="p-5 space-y-2 border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/30">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-600" /> Career Readiness
              </h2>
              <p className="text-3xl font-extrabold text-accent-600">
                <CountUpNumber value={passport.career_readiness.overall_score} suffix="%" />
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{passport.career_readiness.disclaimer}</p>
            </Card>
          )}

          {isSelf && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600" /> Profile Privacy Controls
              </h2>
              <select
                value={privacyForm.profile_visibility}
                onChange={(e) => setPrivacyForm({ ...privacyForm, profile_visibility: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm"
              >
                <option value="PUBLIC">Public (Visible to all members)</option>
                <option value="CONNECTIONS">Connections Only</option>
                <option value="PRIVATE">Private</option>
              </select>
              <label className="flex items-center justify-between text-xs">
                <span>Allow Recruiter Discovery</span>
                <input
                  type="checkbox"
                  checked={privacyForm.allow_recruiter_discovery}
                  onChange={(e) =>
                    setPrivacyForm({ ...privacyForm, allow_recruiter_discovery: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between text-xs">
                <span>Track Profile Views</span>
                <input
                  type="checkbox"
                  checked={privacyForm.track_profile_views}
                  onChange={(e) =>
                    setPrivacyForm({ ...privacyForm, track_profile_views: e.target.checked })
                  }
                />
              </label>
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                onClick={async () => {
                  await nexoraApi.updateProfilePrivacy(privacyForm);
                  await candidatesApi.updateConsent("TALENT_POOL", privacyForm.allow_recruiter_discovery);
                  qc.invalidateQueries({ queryKey: ["profile-privacy"] });
                  pushToast("Privacy settings saved.");
                }}
              >
                Save Privacy
              </Button>
            </Card>
          )}
        </div>
      </div>

      {isSelf && (
        <ProfilePhotoStudioModal
          open={studioOpen}
          initialTab={studioTab}
          initialPhotoUrl={photoUrl}
          initialCoverUrl={coverUrl}
          fullName={passport.full_name}
          currentFrame={passport.profile_frame || "NONE"}
          currentTagline={passport.profile_tagline || ""}
          onClose={() => setStudioOpen(false)}
          onSaved={({ photoUrl: nextPhoto, coverUrl: nextCover }) => {
            if (nextPhoto) setPhotoUrl(nextPhoto);
            if (nextCover) setCoverUrl(nextCover);
            qc.invalidateQueries({ queryKey: ["member-passport", targetId] });
            qc.invalidateQueries({ queryKey: ["candidate-me"] });
          }}
        />
      )}
    </PageTransition>
  );
};
