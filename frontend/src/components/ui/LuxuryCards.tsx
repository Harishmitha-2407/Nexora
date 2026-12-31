import React from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Briefcase,
  Building2,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { Card, ProgressBar, SkillBadge, StatusBadge } from "./index";

export const StatCard: React.FC<{
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: "indigo" | "gold" | "teal" | "emerald";
}> = ({ title, value, subtitle, icon: Icon, accent = "indigo" }) => {
  const iconColors = {
    indigo: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300",
    gold: "bg-gold-50 dark:bg-gold-500/10 text-gold-600 dark:text-gold-300",
    teal: "bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300",
    emerald: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300",
  };
  return (
    <Card className="group relative overflow-hidden p-4 sm:p-5 flex items-start justify-between gap-3 h-full hover:border-gold-300/70 transition">
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-full origin-left scale-x-0 bg-gradient-to-r from-gold-400 via-indigo-500 to-teal-400 transition-transform duration-300 group-hover:scale-x-100"
      />
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
          {title}
        </p>
        <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 truncate">
          {value}
        </p>
        {subtitle && <p className="text-xs text-slate-500 mt-1 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-xl shrink-0 ${iconColors[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </Card>
  );
};

export const CandidateProfileCard: React.FC<{
  name: string;
  headline?: string;
  location?: string;
  experienceYears?: string | number;
  skills: string[];
  completeness?: number;
  profileHref: string;
  actionSlot?: React.ReactNode;
}> = ({
  name,
  headline,
  location,
  experienceYears,
  skills,
  completeness,
  profileHref,
  actionSlot,
}) => (
  <Card className="p-5 flex flex-col justify-between gap-4 h-full hover:shadow-md hover:border-indigo-300/80 transition">
    <div className="space-y-3 min-w-0">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-navy-900 via-indigo-700 to-gold-500 text-white font-bold text-sm flex items-center justify-center shrink-0">
          {name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <Link
            to={profileHref}
            className="text-base font-bold text-slate-900 dark:text-white hover:text-indigo-600 block truncate"
          >
            {name}
          </Link>
          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
            {headline || "Professional Member"}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
            {location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {location}
              </span>
            )}
            {experienceYears !== undefined && <span>{experienceYears} yrs exp</span>}
          </p>
        </div>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((s) => (
            <SkillBadge key={s} label={s} />
          ))}
        </div>
      )}

      {completeness !== undefined && <ProgressBar value={completeness} label="Profile Completeness" accent="gold" />}
    </div>

    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
      <Link
        to={profileHref}
        className="text-xs font-semibold text-indigo-600 dark:text-gold-300 hover:underline"
      >
        View Profile →
      </Link>
      {actionSlot}
    </div>
  </Card>
);

export const JobCard: React.FC<{
  title: string;
  companyName: string;
  location?: string;
  employmentType?: string;
  workMode?: string;
  salaryText?: string;
  skills: string[];
  matchScore?: number;
  detailHref: string;
  actionSlot?: React.ReactNode;
}> = ({
  title,
  companyName,
  location,
  employmentType,
  workMode,
  salaryText,
  skills,
  matchScore,
  detailHref,
  actionSlot,
}) => (
  <Card className="p-5 flex flex-col justify-between gap-4 h-full hover:shadow-md hover:border-indigo-300/80 transition">
    <div className="space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-navy-900 text-gold-300 font-bold text-xs flex items-center justify-center shrink-0">
            <Briefcase className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <Link
              to={detailHref}
              className="text-base font-bold text-slate-900 dark:text-white hover:text-indigo-600 block truncate"
            >
              {title}
            </Link>
            <p className="text-xs font-semibold text-indigo-600 dark:text-gold-300 truncate">
              {companyName}
            </p>
          </div>
        </div>
        {matchScore !== undefined && (
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
            {Math.round(matchScore)}% Match
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {location && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {location}
          </span>
        )}
        {workMode && <span>· {workMode}</span>}
        {employmentType && <span>· {employmentType.replace(/_/g, " ")}</span>}
        {salaryText && <span className="font-semibold text-slate-700 dark:text-slate-200">· {salaryText}</span>}
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((s) => (
            <SkillBadge key={s} label={s} />
          ))}
        </div>
      )}
    </div>

    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
      <Link to={detailHref} className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600">
        View Details →
      </Link>
      {actionSlot}
    </div>
  </Card>
);

export const CompanyCard: React.FC<{
  name: string;
  industry?: string;
  location?: string;
  size?: string;
  activeJobsCount?: number;
  detailHref: string;
  actionSlot?: React.ReactNode;
}> = ({ name, industry, location, size, activeJobsCount, detailHref, actionSlot }) => (
  <Card className="p-5 flex flex-col justify-between gap-4 h-full hover:shadow-md hover:border-gold-300/70 transition">
    <div className="space-y-2.5 min-w-0">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-navy-800 text-indigo-600 dark:text-gold-300 flex items-center justify-center shrink-0">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <Link to={detailHref} className="text-base font-bold text-slate-900 dark:text-white hover:text-indigo-600 block truncate">
            {name}
          </Link>
          <p className="text-xs text-slate-500 truncate">{industry || "Technology"}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs text-slate-500">
        {location && <span>{location}</span>}
        {size && <span>· {size}</span>}
        {activeJobsCount !== undefined && (
          <span className="font-semibold text-indigo-600 dark:text-gold-300">
            · {activeJobsCount} open roles
          </span>
        )}
      </div>
    </div>
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
      <Link to={detailHref} className="text-xs font-semibold text-indigo-600 dark:text-gold-300 hover:underline">
        Explore Company →
      </Link>
      {actionSlot}
    </div>
  </Card>
);

export const RecruiterCard: React.FC<{
  name: string;
  company: string;
  designation?: string;
  actionSlot?: React.ReactNode;
}> = ({ name, company, designation, actionSlot }) => (
  <Card className="p-5 flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 min-w-0">
      <div className="h-10 w-10 rounded-full bg-navy-900 text-gold-300 font-bold text-xs flex items-center justify-center shrink-0">
        {name.slice(0, 2).toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{name}</p>
        <p className="text-xs text-slate-500 truncate">
          {designation || "Talent Acquisition"} · {company}
        </p>
      </div>
    </div>
    {actionSlot}
  </Card>
);

export const NotificationCard: React.FC<{
  category: string;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  onMarkRead?: () => void;
}> = ({ category, title, message, timestamp, isRead, onMarkRead }) => (
  <Card
    className={`p-4 flex items-start justify-between gap-4 ${
      isRead ? "" : "border-indigo-300 dark:border-gold-500/40 bg-indigo-50/40 dark:bg-navy-800/50"
    }`}
  >
    <div className="flex items-start gap-3 min-w-0">
      <div className={`p-2 rounded-xl shrink-0 ${isRead ? "bg-slate-100 text-slate-500" : "bg-indigo-600 text-white"}`}>
        <Bell className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={category} />
          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{title}</p>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{message}</p>
        <p className="text-[11px] text-slate-400 mt-1">{new Date(timestamp).toLocaleString()}</p>
      </div>
    </div>
    {!isRead && onMarkRead && (
      <button
        type="button"
        onClick={onMarkRead}
        className="shrink-0 text-xs font-semibold text-indigo-600 dark:text-gold-300 hover:underline"
      >
        Mark read
      </button>
    )}
  </Card>
);

export const AIRecommendationCard: React.FC<{
  title: string;
  subtitle: string;
  score: number;
  explanation: string;
  matchingSkills: string[];
  missingSkills: string[];
  actionSlot?: React.ReactNode;
}> = ({ title, subtitle, score, explanation, matchingSkills, missingSkills, actionSlot }) => (
  <Card className="p-5 flex flex-col justify-between gap-4 h-full hover:border-indigo-300 transition">
    <div className="space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-gold-300">
            <Sparkles className="h-3.5 w-3.5" /> Explainable AI Match
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">{title}</h3>
          <p className="text-xs text-slate-500 truncate">{subtitle}</p>
        </div>
        <span className="shrink-0 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold">
          {Math.round(score)}%
        </span>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-navy-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
        {explanation}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {matchingSkills.slice(0, 5).map((s) => (
          <SkillBadge key={s} label={s} tone="matched" />
        ))}
        {missingSkills.slice(0, 4).map((s) => (
          <SkillBadge key={s} label={`Missing: ${s}`} tone="missing" />
        ))}
      </div>
    </div>
    {actionSlot && (
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
        {actionSlot}
      </div>
    )}
  </Card>
);
