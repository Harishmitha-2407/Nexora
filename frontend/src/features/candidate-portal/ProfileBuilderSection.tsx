import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Briefcase,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  Globe,
  GraduationCap,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { candidatesApi, resumesApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { LinkedInPostComposer } from "../../components/social/LinkedInSocial";
import {
  FRAME_PRESETS,
  ProfilePhotoStudioModal,
  type FrameKey,
} from "../../components/profile/ProfilePhotoStudioModal";
import {
  Button,
  Card,
  InputField,
  ProgressBar,
  SelectField,
  SkillBadge,
  StatusBadge,
  TabsBar,
  TextareaField,
} from "../../components/ui";
import { useToast } from "../../context/ToastContext";

interface SkillItemDraft {
  name: string;
  category: string;
  proficiency_level: string;
  years_of_experience: string;
}

export const CompleteProfileBuilder: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [sectionTab, setSectionTab] = useState("basic");
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<"portrait" | "cover">("portrait");

  const { data: profile, isLoading } = useQuery({
    queryKey: ["candidate-me"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
  });
  const { data: resumes } = useQuery({
    queryKey: ["candidate-resumes"],
    queryFn: () => resumesApi.list().then((r) => r.data.results ?? []),
  });

  // Basic + About + Additional + Preferences State
  const [basic, setBasic] = useState({
    full_name: "",
    username: "",
    phone: "",
    headline: "",
    current_position: "",
    country: "",
    city: "",
    location: "",
    website_url: "",
    linkedin_url: "",
    github_url: "",
    portfolio_url: "",
    summary: "",
    career_objective: "",
    career_goal: "",
    total_experience_years: "0",
    preferred_work_mode: "HYBRID",
    preferred_employment_type: "FULL_TIME",
    preferred_locations: "",
    notice_period_days: "",
    expected_salary: "",
    salary_currency: "USD",
    open_to_work: true,
    is_fresher: false,
    is_profile_published: true,
    technical_interests: "",
    areas_of_expertise: "",
    languages: "",
    achievements: "",
    volunteer_experience: "",
    publications: "",
    awards: "",
    courses: "",
    professional_memberships: "",
    personal_interests: "",
  });

  const [skillsDraft, setSkillsDraft] = useState<SkillItemDraft[]>([]);
  const [newSkill, setNewSkill] = useState<SkillItemDraft>({
    name: "",
    category: "TECHNICAL",
    proficiency_level: "INTERMEDIATE",
    years_of_experience: "1",
  });

  // Sub-item draft forms
  const [expForm, setExpForm] = useState({
    job_title: "",
    company_name: "",
    employment_type: "FULL_TIME",
    location: "",
    start_date: "",
    end_date: "",
    is_current: false,
    description: "",
    responsibilities: "",
    achievements: "",
    technologies_used: "",
  });
  const [eduForm, setEduForm] = useState({
    institution: "",
    degree: "",
    field_of_study: "",
    department: "",
    specialization: "",
    start_date: "",
    end_date: "",
    grade: "",
    description: "",
    academic_achievements: "",
  });
  const [projForm, setProjForm] = useState({
    title: "",
    description: "",
    role_and_contribution: "",
    technologies: "",
    github_url: "",
    live_demo_url: "",
    is_team_project: false,
  });
  const [certForm, setCertForm] = useState({
    name: "",
    issuing_organization: "",
    issue_date: "",
    expiry_date: "",
    credential_url: "",
    achievement_description: "",
  });

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setBasic({
      full_name: profile.full_name || "",
      username: profile.username || "",
      phone: profile.phone || "",
      headline: profile.headline || "",
      current_position: profile.current_position || "",
      country: profile.country || "",
      city: profile.city || "",
      location: profile.location || "",
      website_url: profile.website_url || "",
      linkedin_url: profile.linkedin_url || "",
      github_url: profile.github_url || "",
      portfolio_url: profile.portfolio_url || "",
      summary: profile.summary || "",
      career_objective: profile.career_objective || "",
      career_goal: profile.career_goal || "",
      total_experience_years: String(profile.total_experience_years ?? "0"),
      preferred_work_mode: profile.preferred_work_mode || "HYBRID",
      preferred_employment_type: profile.preferred_employment_type || "FULL_TIME",
      preferred_locations: (profile.preferred_locations || []).join(", "),
      notice_period_days: profile.notice_period_days != null ? String(profile.notice_period_days) : "",
      expected_salary: profile.expected_salary ?? "",
      salary_currency: profile.salary_currency || "USD",
      open_to_work: profile.open_to_work ?? true,
      is_fresher: profile.is_fresher ?? false,
      is_profile_published: profile.is_profile_published ?? true,
      technical_interests: (profile.technical_interests || []).join(", "),
      areas_of_expertise: (profile.areas_of_expertise || []).join(", "),
      languages: (profile.languages || []).join(", "),
      achievements: (profile.achievements || []).join(", "),
      volunteer_experience: (profile.volunteer_experience || []).join(", "),
      publications: (profile.publications || []).join(", "),
      awards: (profile.awards || []).join(", "),
      courses: (profile.courses || []).join(", "),
      professional_memberships: (profile.professional_memberships || []).join(", "),
      personal_interests: (profile.personal_interests || []).join(", "),
    });
    setSkillsDraft(
      (profile.skills || []).map((s) => ({
        name: s.canonical_name || s.name,
        category: s.category || "TECHNICAL",
        proficiency_level: s.proficiency_level || "INTERMEDIATE",
        years_of_experience: s.years_of_experience ? String(s.years_of_experience) : "",
      })),
    );
    if (profile.has_photo) {
      candidatesApi
        .photoBlob()
        .then((r) => setPhotoPreview(URL.createObjectURL(r.data)))
        .catch(() => {});
    }
    if (profile.has_cover) {
      candidatesApi
        .coverBlob()
        .then((r) => setCoverPreview(URL.createObjectURL(r.data)))
        .catch(() => {});
    }
  }, [profile]);

  const csvToList = (val: string) =>
    val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      candidatesApi.updateMe({
        full_name: basic.full_name,
        username: basic.username,
        phone: basic.phone,
        headline: basic.headline,
        current_position: basic.current_position,
        country: basic.country,
        city: basic.city,
        location: basic.location || [basic.city, basic.country].filter(Boolean).join(", "),
        website_url: basic.website_url,
        linkedin_url: basic.linkedin_url,
        github_url: basic.github_url,
        portfolio_url: basic.portfolio_url,
        summary: basic.summary,
        career_objective: basic.career_objective,
        career_goal: basic.career_goal,
        total_experience_years: Number(basic.total_experience_years || 0),
        preferred_work_mode: basic.preferred_work_mode,
        preferred_employment_type: basic.preferred_employment_type,
        preferred_locations: csvToList(basic.preferred_locations),
        notice_period_days: basic.notice_period_days ? Number(basic.notice_period_days) : null,
        expected_salary: basic.expected_salary ? Number(basic.expected_salary) : null,
        salary_currency: basic.salary_currency,
        open_to_work: basic.open_to_work,
        is_fresher: basic.is_fresher,
        is_profile_published: basic.is_profile_published,
        technical_interests: csvToList(basic.technical_interests),
        areas_of_expertise: csvToList(basic.areas_of_expertise),
        languages: csvToList(basic.languages),
        achievements: csvToList(basic.achievements),
        volunteer_experience: csvToList(basic.volunteer_experience),
        publications: csvToList(basic.publications),
        awards: csvToList(basic.awards),
        courses: csvToList(basic.courses),
        professional_memberships: csvToList(basic.professional_memberships),
        personal_interests: csvToList(basic.personal_interests),
        skill_items: skillsDraft.map((s) => ({
          name: s.name,
          category: s.category,
          proficiency_level: s.proficiency_level,
          years_of_experience: s.years_of_experience ? Number(s.years_of_experience) : null,
        })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["candidate-me"] });
      qc.invalidateQueries({ queryKey: ["member-passport"] });
      pushToast("Career Passport saved cleanly!", "success");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  if (isLoading || !profile) {
    return <Card className="p-8 text-sm text-slate-500">Loading Profile Builder...</Card>;
  }

  const publicUrl = `${window.location.origin}/u/${profile.user}`;

  const handleDownloadPdf = async () => {
    try {
      const resp = await candidatesApi.summaryPdf();
      const url = URL.createObjectURL(resp.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${profile.full_name.replace(/\s+/g, "_")}_NEXORA_Profile.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast("Profile PDF downloaded!");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to export PDF."), "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Luxury Banner & Quick Actions */}
      <Card className="overflow-hidden">
        <div
          className="h-36 bg-gradient-to-r from-navy-950 via-indigo-900 to-navy-800 relative bg-cover bg-center"
          style={coverPreview ? { backgroundImage: `url(${coverPreview})` } : undefined}
        >
          <button
            type="button"
            onClick={() => {
              setStudioTab("cover");
              setStudioOpen(true);
            }}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-950/75 text-white text-xs font-semibold hover:bg-navy-950 border border-white/15"
          >
            <Camera className="h-3.5 w-3.5 text-gold-300" /> Customize Banner
          </button>
        </div>

        <div className="px-6 pb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
            <div className="-mt-12 relative z-10 h-24 w-24 rounded-2xl bg-white dark:bg-charcoal border-4 border-white dark:border-charcoal shadow-lg overflow-hidden flex items-center justify-center shrink-0">
              {photoPreview ? (
                <img src={photoPreview} alt={profile.full_name} className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl font-extrabold text-indigo-700">
                  {profile.full_name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setStudioTab("portrait");
                  setStudioOpen(true);
                }}
                title="Open Photo, Crop, Filters & Tagline Studio"
                aria-label="Open portrait studio"
                className="absolute bottom-1 right-1 p-1.5 rounded-lg bg-navy-950/85 text-gold-300 cursor-pointer hover:bg-navy-900 border border-white/20"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="min-w-0 pt-1 sm:pt-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white truncate">
                  {basic.full_name || profile.full_name}
                </h1>
                <StatusBadge status={basic.is_profile_published ? "PUBLISHED" : "DRAFT"} />
                {profile.profile_frame &&
                  profile.profile_frame !== "NONE" &&
                  profile.profile_frame in FRAME_PRESETS && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                        FRAME_PRESETS[profile.profile_frame as FrameKey].pillCls
                      }`}
                    >
                      {profile.profile_tagline || FRAME_PRESETS[profile.profile_frame as FrameKey].defaultTagline}
                    </span>
                  )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 truncate">
                {basic.headline || "Add your professional headline below"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(publicUrl);
                pushToast("Profile link copied to clipboard!");
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy Link
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownloadPdf}>
              <Download className="h-3.5 w-3.5" /> Export PDF
            </Button>
            <Link to="/profile">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-3.5 w-3.5" /> Preview Public Profile
              </Button>
            </Link>
            <Button
              variant="gold"
              size="sm"
              onClick={() => saveProfileMutation.mutate()}
              disabled={saveProfileMutation.isPending}
            >
              <Save className="h-3.5 w-3.5" />
              {saveProfileMutation.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Profile Completeness & Suggestions */}
      <Card className="p-5 space-y-3">
        <ProgressBar
          value={profile.profile_completeness}
          label="Career Passport Completeness (Calculated without forcing private data)"
          accent="gold"
        />
        {(profile.missing_sections ?? []).length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-slate-500">Suggested additions:</span>
            {(profile.missing_sections ?? []).map((m) => (
              <SkillBadge key={m} label={m} tone="gold" />
            ))}
          </div>
        )}
      </Card>

      {/* Builder Section Navigation */}
      <TabsBar
        activeTab={sectionTab}
        onChange={setSectionTab}
        tabs={[
          { id: "basic", label: "Basic & Links", icon: UserCheck },
          { id: "about", label: "About & Bio", icon: BookOpen },
          { id: "experience", label: "Experience", icon: Briefcase },
          { id: "education", label: "Education", icon: GraduationCap },
          { id: "skills", label: "Skills", icon: Sparkles },
          { id: "projects", label: "Projects", icon: FolderGit2 },
          { id: "certifications", label: "Certifications & Extras", icon: Award },
          { id: "preferences", label: "Preferences & Resumes", icon: Layers },
        ]}
      />

      {/* TAB 1: Basic Info */}
      {sectionTab === "basic" && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Basic Identity & Links</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <InputField label="Full Name" value={basic.full_name} onChange={(e) => setBasic({ ...basic, full_name: e.target.value })} />
            <InputField label="Profile Handle / Username" placeholder="e.g. arjun-verma" value={basic.username} onChange={(e) => setBasic({ ...basic, username: e.target.value })} />
            <InputField label="Phone (with country code)" placeholder="+91 9876543210" value={basic.phone} onChange={(e) => setBasic({ ...basic, phone: e.target.value })} />
            <InputField label="Professional Headline" placeholder="Senior Python & React Engineer" value={basic.headline} onChange={(e) => setBasic({ ...basic, headline: e.target.value })} />
            <InputField label="Current Position" value={basic.current_position} onChange={(e) => setBasic({ ...basic, current_position: e.target.value })} />
            <InputField label="Total Experience (Years)" type="number" step="0.5" value={basic.total_experience_years} onChange={(e) => setBasic({ ...basic, total_experience_years: e.target.value })} />
            <InputField label="Country" placeholder="India" value={basic.country} onChange={(e) => setBasic({ ...basic, country: e.target.value })} />
            <InputField label="City" placeholder="Bengaluru" value={basic.city} onChange={(e) => setBasic({ ...basic, city: e.target.value })} />
            <InputField label="Display Location" placeholder="Bengaluru, India" value={basic.location} onChange={(e) => setBasic({ ...basic, location: e.target.value })} />
            <InputField label="Personal Website" placeholder="https://..." value={basic.website_url} onChange={(e) => setBasic({ ...basic, website_url: e.target.value })} />
            <InputField label="LinkedIn URL" placeholder="https://linkedin.com/in/..." value={basic.linkedin_url} onChange={(e) => setBasic({ ...basic, linkedin_url: e.target.value })} />
            <InputField label="GitHub URL" placeholder="https://github.com/..." value={basic.github_url} onChange={(e) => setBasic({ ...basic, github_url: e.target.value })} />
            <InputField label="Portfolio URL" placeholder="https://..." value={basic.portfolio_url} onChange={(e) => setBasic({ ...basic, portfolio_url: e.target.value })} />
          </div>
          <div className="pt-2 flex justify-end">
            <Button onClick={() => saveProfileMutation.mutate()} disabled={saveProfileMutation.isPending}>
              Save Basic Details
            </Button>
          </div>
        </Card>
      )}

      {/* TAB 2: About & Bio */}
      {sectionTab === "about" && (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Professional Summary & Career Goals</h2>
          <TextareaField
            label="Professional Introduction & Summary"
            rows={4}
            maxChars={1500}
            currentLength={basic.summary.length}
            value={basic.summary}
            onChange={(e) => setBasic({ ...basic, summary: e.target.value })}
            placeholder="Describe your real engineering experience, impact, and specialties..."
          />
          <TextareaField
            label="Career Objective"
            rows={3}
            maxChars={800}
            currentLength={basic.career_objective.length}
            value={basic.career_objective}
            onChange={(e) => setBasic({ ...basic, career_objective: e.target.value })}
            placeholder="What impact and engineering problems do you want to tackle next?"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField label="Target Career Goal / Role" value={basic.career_goal} onChange={(e) => setBasic({ ...basic, career_goal: e.target.value })} />
            <InputField label="Areas of Expertise (comma separated)" placeholder="Backend APIs, Distributed Systems, NLP" value={basic.areas_of_expertise} onChange={(e) => setBasic({ ...basic, areas_of_expertise: e.target.value })} />
            <InputField label="Technical Interests (comma separated)" placeholder="LLMs, Cloud Native, PostgreSQL Performance" value={basic.technical_interests} onChange={(e) => setBasic({ ...basic, technical_interests: e.target.value })} />
            <InputField label="Key Achievements (comma separated)" value={basic.achievements} onChange={(e) => setBasic({ ...basic, achievements: e.target.value })} />
          </div>
          <div className="pt-2 flex justify-end">
            <Button onClick={() => saveProfileMutation.mutate()} disabled={saveProfileMutation.isPending}>
              Save About & Goals
            </Button>
          </div>
        </Card>
      )}

      {/* TAB 3: Experience */}
      {sectionTab === "experience" && (
        <div className="space-y-5">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Work Experience Timeline</h2>
            {(profile.experience_entries ?? []).map((item, idx) => (
              <div key={item.id} className="p-4 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="font-bold text-sm text-slate-900 dark:text-white">
                    {item.job_title} · {item.company_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.employment_type || "FULL_TIME"} · {item.location || "Flexible"} · {item.start_date || "Start"} – {item.is_current ? "Present" : item.end_date || "End"}
                  </p>
                  {item.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{item.description}</p>}
                  {(item.technologies_used ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(item.technologies_used ?? []).map((t) => (
                        <SkillBadge key={t} label={t} />
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={async () => {
                      await candidatesApi.updateExperience(item.id, { display_order: Math.max(0, idx - 1) });
                      qc.invalidateQueries({ queryKey: ["candidate-me"] });
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                    aria-label="Move experience up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === profile.experience_entries.length - 1}
                    onClick={async () => {
                      await candidatesApi.updateExperience(item.id, { display_order: idx + 1 });
                      qc.invalidateQueries({ queryKey: ["candidate-me"] });
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 disabled:opacity-30"
                    aria-label="Move experience down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await candidatesApi.deleteExperience(item.id);
                      qc.invalidateQueries({ queryKey: ["candidate-me"] });
                      pushToast("Experience removed.", "info");
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    aria-label="Delete experience"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add New Experience</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <InputField label="Job Title" value={expForm.job_title} onChange={(e) => setExpForm({ ...expForm, job_title: e.target.value })} />
              <InputField label="Company Name" value={expForm.company_name} onChange={(e) => setExpForm({ ...expForm, company_name: e.target.value })} />
              <SelectField label="Employment Type" value={expForm.employment_type} onChange={(e) => setExpForm({ ...expForm, employment_type: e.target.value })}>
                <option value="FULL_TIME">Full-Time</option>
                <option value="PART_TIME">Part-Time</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="CONTRACT">Contract</option>
                <option value="FREELANCE">Freelance</option>
              </SelectField>
              <InputField label="Location" value={expForm.location} onChange={(e) => setExpForm({ ...expForm, location: e.target.value })} />
              <InputField label="Start Date" type="date" value={expForm.start_date} onChange={(e) => setExpForm({ ...expForm, start_date: e.target.value })} />
              <InputField label="End Date" type="date" disabled={expForm.is_current} value={expForm.end_date} onChange={(e) => setExpForm({ ...expForm, end_date: e.target.value })} />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={expForm.is_current} onChange={(e) => setExpForm({ ...expForm, is_current: e.target.checked })} />
              I currently work here
            </label>
            <TextareaField label="Role Description" rows={2} value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
            <InputField label="Technologies Used (comma separated)" placeholder="Python, Django, PostgreSQL" value={expForm.technologies_used} onChange={(e) => setExpForm({ ...expForm, technologies_used: e.target.value })} />
            <Button
              onClick={async () => {
                if (!expForm.job_title || !expForm.company_name) return;
                await candidatesApi.addExperience({
                  ...expForm,
                  start_date: expForm.start_date || null,
                  end_date: expForm.is_current ? null : expForm.end_date || null,
                  technologies_used: csvToList(expForm.technologies_used),
                });
                setExpForm({
                  job_title: "",
                  company_name: "",
                  employment_type: "FULL_TIME",
                  location: "",
                  start_date: "",
                  end_date: "",
                  is_current: false,
                  description: "",
                  responsibilities: "",
                  achievements: "",
                  technologies_used: "",
                });
                qc.invalidateQueries({ queryKey: ["candidate-me"] });
                pushToast("Experience added!");
              }}
            >
              <Plus className="h-4 w-4" /> Add Experience
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 4: Education */}
      {sectionTab === "education" && (
        <div className="space-y-5">
          <Card className="p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Education Records</h2>
            {(profile.education_entries ?? []).map((item) => (
              <div key={item.id} className="p-4 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">
                    {item.degree} {item.field_of_study} {item.specialization ? `· ${item.specialization}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.institution} {item.department ? `(${item.department})` : ""} {item.grade ? `· Grade/CGPA: ${item.grade}` : ""}
                  </p>
                  {item.academic_achievements && <p className="text-xs text-slate-600 mt-1">{item.academic_achievements}</p>}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await candidatesApi.deleteEducation(item.id);
                    qc.invalidateQueries({ queryKey: ["candidate-me"] });
                    pushToast("Education entry deleted.", "info");
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Education</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <InputField label="Institution Name" value={eduForm.institution} onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })} />
              <InputField label="Degree" placeholder="B.Tech / B.E / M.S" value={eduForm.degree} onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })} />
              <InputField label="Department" placeholder="Computer Science" value={eduForm.department} onChange={(e) => setEduForm({ ...eduForm, department: e.target.value })} />
              <InputField label="Specialization" placeholder="AI & Data Science" value={eduForm.specialization} onChange={(e) => setEduForm({ ...eduForm, specialization: e.target.value })} />
              <InputField label="Start Date" type="date" value={eduForm.start_date} onChange={(e) => setEduForm({ ...eduForm, start_date: e.target.value })} />
              <InputField label="Graduation Date" type="date" value={eduForm.end_date} onChange={(e) => setEduForm({ ...eduForm, end_date: e.target.value })} />
              <InputField label="Grade / CGPA (optional)" value={eduForm.grade} onChange={(e) => setEduForm({ ...eduForm, grade: e.target.value })} />
              <InputField label="Academic Achievements" value={eduForm.academic_achievements} onChange={(e) => setEduForm({ ...eduForm, academic_achievements: e.target.value })} />
            </div>
            <Button
              onClick={async () => {
                if (!eduForm.institution || !eduForm.degree) return;
                await candidatesApi.addEducation({
                  ...eduForm,
                  field_of_study: eduForm.department || eduForm.specialization,
                  start_date: eduForm.start_date || null,
                  end_date: eduForm.end_date || null,
                });
                setEduForm({
                  institution: "",
                  degree: "",
                  field_of_study: "",
                  department: "",
                  specialization: "",
                  start_date: "",
                  end_date: "",
                  grade: "",
                  description: "",
                  academic_achievements: "",
                });
                qc.invalidateQueries({ queryKey: ["candidate-me"] });
                pushToast("Education added!");
              }}
            >
              <Plus className="h-4 w-4" /> Add Education
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 5: Skills Manager */}
      {sectionTab === "skills" && (
        <Card className="p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Categorized Skills & Proficiency</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <InputField label="Skill Name" placeholder="e.g. Python, Docker, SQL" value={newSkill.name} onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })} />
            <SelectField label="Category" value={newSkill.category} onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}>
              <option value="LANGUAGES">Programming Language</option>
              <option value="FRAMEWORKS">Framework / Library</option>
              <option value="DATABASES">Database</option>
              <option value="CLOUD">Cloud & DevOps</option>
              <option value="TECHNICAL">Core Technical</option>
              <option value="SOFT_SKILLS">Soft / Leadership</option>
            </SelectField>
            <SelectField label="Proficiency" value={newSkill.proficiency_level} onChange={(e) => setNewSkill({ ...newSkill, proficiency_level: e.target.value })}>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
              <option value="EXPERT">Expert</option>
            </SelectField>
            <div className="flex items-end">
              <Button
                className="w-full"
                onClick={() => {
                  if (!newSkill.name.trim()) return;
                  setSkillsDraft((prev) => [...prev, newSkill]);
                  setNewSkill({ ...newSkill, name: "" });
                }}
              >
                <Plus className="h-4 w-4" /> Add Skill
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {skillsDraft.map((s, idx) => (
              <div key={`${s.name}-${idx}`} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <SkillBadge label={s.name} tone="gold" />
                  <span className="text-xs text-slate-500">{s.category} · {s.proficiency_level}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSkillsDraft((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button onClick={() => saveProfileMutation.mutate()} disabled={saveProfileMutation.isPending}>
              Save Skills & Order
            </Button>
          </div>
        </Card>
      )}

      {/* TAB 6: Projects Portfolio */}
      {sectionTab === "projects" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(profile.projects ?? []).map((p) => (
              <Card key={p.id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white">{p.title}</h3>
                    <button
                      type="button"
                      onClick={async () => {
                        await candidatesApi.deleteProject(p.id);
                        qc.invalidateQueries({ queryKey: ["candidate-me"] });
                        pushToast("Project removed.", "info");
                      }}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(p.technologies ?? []).map((t) => (
                      <SkillBadge key={t} label={t} />
                    ))}
                  </div>
                </div>
                <div className="flex gap-3 text-xs font-semibold text-indigo-600 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {p.github_url && (
                    <a href={p.github_url} target="_blank" rel="noreferrer" className="hover:underline">
                      GitHub →
                    </a>
                  )}
                  {p.live_demo_url && (
                    <a href={p.live_demo_url} target="_blank" rel="noreferrer" className="hover:underline">
                      Live Demo →
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Portfolio Project</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <InputField label="Project Name" value={projForm.title} onChange={(e) => setProjForm({ ...projForm, title: e.target.value })} />
              <InputField label="Your Role & Contribution" value={projForm.role_and_contribution} onChange={(e) => setProjForm({ ...projForm, role_and_contribution: e.target.value })} />
              <InputField label="Technologies (comma separated)" placeholder="React, Django, PostgreSQL" value={projForm.technologies} onChange={(e) => setProjForm({ ...projForm, technologies: e.target.value })} />
              <InputField label="GitHub Repository URL" value={projForm.github_url} onChange={(e) => setProjForm({ ...projForm, github_url: e.target.value })} />
              <InputField label="Live Demo URL" value={projForm.live_demo_url} onChange={(e) => setProjForm({ ...projForm, live_demo_url: e.target.value })} />
            </div>
            <TextareaField label="Project Description" rows={2} value={projForm.description} onChange={(e) => setProjForm({ ...projForm, description: e.target.value })} />
            <Button
              onClick={async () => {
                if (!projForm.title) return;
                await candidatesApi.addProject({
                  ...projForm,
                  technologies: csvToList(projForm.technologies),
                });
                setProjForm({
                  title: "",
                  description: "",
                  role_and_contribution: "",
                  technologies: "",
                  github_url: "",
                  live_demo_url: "",
                  is_team_project: false,
                });
                qc.invalidateQueries({ queryKey: ["candidate-me"] });
                pushToast("Project added to portfolio!");
              }}
            >
              <Plus className="h-4 w-4" /> Add Project
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 7: Certifications & Additional Profile Sections */}
      {sectionTab === "certifications" && (
        <div className="space-y-5">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Certifications</h2>
            {(profile.certifications ?? []).map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.issuing_organization} {c.issue_date ? `· Issued ${c.issue_date}` : ""}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await candidatesApi.deleteCertification(c.id);
                    qc.invalidateQueries({ queryKey: ["candidate-me"] });
                  }}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <InputField label="Certification Title" value={certForm.name} onChange={(e) => setCertForm({ ...certForm, name: e.target.value })} />
              <InputField label="Issuing Organization" value={certForm.issuing_organization} onChange={(e) => setCertForm({ ...certForm, issuing_organization: e.target.value })} />
              <InputField label="Issue Date" type="date" value={certForm.issue_date} onChange={(e) => setCertForm({ ...certForm, issue_date: e.target.value })} />
              <InputField label="Credential URL" value={certForm.credential_url} onChange={(e) => setCertForm({ ...certForm, credential_url: e.target.value })} />
            </div>
            <Button
              onClick={async () => {
                if (!certForm.name) return;
                await candidatesApi.addCertification({
                  ...certForm,
                  issue_date: certForm.issue_date || null,
                  expiry_date: certForm.expiry_date || null,
                });
                setCertForm({ name: "", issuing_organization: "", issue_date: "", expiry_date: "", credential_url: "", achievement_description: "" });
                qc.invalidateQueries({ queryKey: ["candidate-me"] });
                pushToast("Certification added!");
              }}
            >
              <Plus className="h-4 w-4" /> Add Certification
            </Button>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Additional Sections (Languages, Awards, Publications & More)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField label="Languages" placeholder="English, Tamil, Hindi" value={basic.languages} onChange={(e) => setBasic({ ...basic, languages: e.target.value })} />
              <InputField label="Awards & Honors" value={basic.awards} onChange={(e) => setBasic({ ...basic, awards: e.target.value })} />
              <InputField label="Publications" value={basic.publications} onChange={(e) => setBasic({ ...basic, publications: e.target.value })} />
              <InputField label="Courses Completed" value={basic.courses} onChange={(e) => setBasic({ ...basic, courses: e.target.value })} />
              <InputField label="Volunteer Experience" value={basic.volunteer_experience} onChange={(e) => setBasic({ ...basic, volunteer_experience: e.target.value })} />
              <InputField label="Professional Memberships" value={basic.professional_memberships} onChange={(e) => setBasic({ ...basic, professional_memberships: e.target.value })} />
            </div>
            <Button onClick={() => saveProfileMutation.mutate()} disabled={saveProfileMutation.isPending}>
              Save Additional Sections
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 8: Preferences & Resumes */}
      {sectionTab === "preferences" && (
        <Card className="p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Career Preferences & Resumes</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SelectField label="Preferred Work Mode" value={basic.preferred_work_mode} onChange={(e) => setBasic({ ...basic, preferred_work_mode: e.target.value })}>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">On-site</option>
            </SelectField>
            <SelectField label="Preferred Employment Type" value={basic.preferred_employment_type} onChange={(e) => setBasic({ ...basic, preferred_employment_type: e.target.value })}>
              <option value="FULL_TIME">Full-Time</option>
              <option value="PART_TIME">Part-Time</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="CONTRACT">Contract</option>
            </SelectField>
            <InputField label="Preferred Locations (comma separated)" value={basic.preferred_locations} onChange={(e) => setBasic({ ...basic, preferred_locations: e.target.value })} />
            <InputField label="Notice Period (Days)" type="number" value={basic.notice_period_days} onChange={(e) => setBasic({ ...basic, notice_period_days: e.target.value })} />
            <InputField label="Expected Salary (Voluntary)" type="number" value={basic.expected_salary} onChange={(e) => setBasic({ ...basic, expected_salary: e.target.value })} />
            <InputField label="Salary Currency" value={basic.salary_currency} onChange={(e) => setBasic({ ...basic, salary_currency: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={basic.open_to_work} onChange={(e) => setBasic({ ...basic, open_to_work: e.target.checked })} />
              Open to New Opportunities
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={basic.is_fresher} onChange={(e) => setBasic({ ...basic, is_fresher: e.target.checked })} />
              Student / Fresher Profile
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={basic.is_profile_published} onChange={(e) => setBasic({ ...basic, is_profile_published: e.target.checked })} />
              Publish Career Passport
            </label>
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Uploaded resumes: <strong>{resumes?.length ?? 0}</strong>{" "}
              <Link to="/candidate/resumes" className="text-indigo-600 font-semibold hover:underline ml-2">
                Manage PDF / DOCX Resumes & AI Parser →
              </Link>
            </div>
            <Button onClick={() => saveProfileMutation.mutate()} disabled={saveProfileMutation.isPending}>
              Save Career Preferences
            </Button>
          </div>
        </Card>
      )}

      {/* LinkedIn-Style Create a Post right from Profile */}
      <LinkedInPostComposer title="Create a Post from Your Profile (Image, Video, Document, Poll, Project)" />

      <ProfilePhotoStudioModal
        open={studioOpen}
        initialTab={studioTab}
        initialPhotoUrl={photoPreview}
        initialCoverUrl={coverPreview}
        fullName={basic.full_name || profile.full_name}
        currentFrame={profile.profile_frame || "NONE"}
        currentTagline={profile.profile_tagline || ""}
        onClose={() => setStudioOpen(false)}
        onSaved={({ photoUrl: nextPhoto, coverUrl: nextCover }) => {
          if (nextPhoto) setPhotoPreview(nextPhoto);
          if (nextCover) setCoverPreview(nextCover);
          qc.invalidateQueries({ queryKey: ["candidate-me"] });
          qc.invalidateQueries({ queryKey: ["member-passport", profile.user] });
        }}
      />
    </div>
  );
};
