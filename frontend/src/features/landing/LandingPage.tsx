import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  FileCheck2,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Kanban,
  Lock,
  MapPin,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { jobsApi } from "../../api/endpoints";
import { NexoraLogo } from "../../components/ui/NexoraLogo";
import { Card, SkeletonBlock } from "../../components/ui";
import {
  FloatingEmblem3D,
  OrbitalAmbient2D,
  PerspectiveTiltCard3D,
} from "../../components/motion/MotionPrimitives";
import { useAuth } from "../../context/AuthContext";
import { MEMBER_ROLE_CODES } from "../../types";

const CANDIDATE_CAPABILITIES = [
  {
    icon: Sparkles,
    title: "Two-Way SmartMatch AI",
    desc: "Automatic job matching using SentenceTransformer embeddings, required/preferred skill coverage, project evidence, and explainable score breakdowns.",
  },
  {
    icon: ImageIcon,
    title: "LinkedIn-Style Profile & Media Posts",
    desc: "Share updates directly from your dashboard or profile with Photos, Videos, Documents (PDF/DOCX), Polls, Job Shares, and Project Showcases.",
  },
  {
    icon: FileText,
    title: "AI Resume Parser & PDF Studio",
    desc: "Upload PDF/DOCX resumes for structured extraction, review accuracy, analyze job alignment, and build downloadable PDF resumes.",
  },
  {
    icon: Target,
    title: "Skill Gap & Career Roadmap",
    desc: "Compare your current skills against target roles, get prioritized missing-skill lists, and track learning milestones.",
  },
  {
    icon: Rocket,
    title: "Fresher Launchpad & Challenges",
    desc: "Showcase GitHub repositories and live demos, solve practical engineering challenges, and discover entry-level/internship roles.",
  },
  {
    icon: Compass,
    title: "Real-Time Network & Messaging",
    desc: "Connect with peers, mentors, and recruiters, join professional communities & events, and message via WebSockets.",
  },
  {
    icon: Calendar,
    title: "Application & Interview Tracker",
    desc: "Apply with screening questions, monitor every status transition live, view scheduled interviews, and manage offers.",
  },
  {
    icon: Lock,
    title: "Privacy & Consent Controls",
    desc: "Control profile visibility (Public, Connections Only, Private), recruiter discovery consent, and Smart Job Alerts preferences.",
  },
];

const RECRUITER_CAPABILITIES = [
  {
    icon: BarChart3,
    title: "Live Recruiter Studio & Analytics",
    desc: "Real-time PostgreSQL KPIs, recruitment funnel charts, applications over time, average time-to-hire, and CSV/Excel/PDF exports.",
  },
  {
    icon: Users,
    title: "Recruiter SmartMatch Discovery",
    desc: "Automatically surfaces consented & applicant candidates whenever you publish or update a job — with bias-free scoring & privacy masking.",
  },
  {
    icon: Kanban,
    title: "10-Stage Visual Kanban Pipeline",
    desc: "Drag-and-drop candidates across Applied, Resume Review, Shortlisted, Assessment, Interview, Final Review, Offered, and Hired.",
  },
  {
    icon: Briefcase,
    title: "Full Job Vacancy Lifecycle",
    desc: "Draft, publish, pause, close, reopen, archive, or duplicate vacancies with custom screening questions and normalized skill tags.",
  },
  {
    icon: Calendar,
    title: "Interview Calendar & Scorecards",
    desc: "Schedule HR, technical, coding, or managerial interviews with conflict detection and structured multi-interviewer feedback forms.",
  },
  {
    icon: FileCheck2,
    title: "Approval-Gated Offer Management",
    desc: "Create compensation offers, enforce multi-step approvals before sending, and track acceptance, rejection, or expiry.",
  },
  {
    icon: ShieldCheck,
    title: "Strict Multi-Tenant Isolation",
    desc: "Company-scoped RBAC for Super Admins, Company Admins, Recruiters, Hiring Managers, and Interviewers with full audit trails.",
  },
  {
    icon: MessageSquare,
    title: "Shared Hiring & Community Feed",
    desc: "Publish open job announcements, company culture updates, videos, and documents visible directly to both candidates and hiring teams.",
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [roleView, setRoleView] = useState<"CANDIDATE" | "RECRUITER">("CANDIDATE");

  const { data: publicJobs, isLoading: jobsLoading } = useQuery({
    queryKey: ["landing-public-jobs"],
    queryFn: () => jobsApi.publicList().then((r) => r.data),
  });

  const dashboardHref = user
    ? MEMBER_ROLE_CODES.includes(user.role_code)
      ? "/candidate/dashboard"
      : "/app/dashboard"
    : "/login";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-navy-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <NexoraLogo light={false} />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#overview" className="hover:text-indigo-600 transition">
              What is NEXORA
            </a>
            <a href="#features" className="hover:text-indigo-600 transition">
              Recruiter & Candidate Features
            </a>
            <a href="#open-jobs" className="hover:text-indigo-600 transition">
              Live Jobs
            </a>
            <Link to="/jobs" className="hover:text-indigo-600 transition">
              Job Board
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={dashboardHref}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm"
              >
                Open Workspace <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register/candidate"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition"
                >
                  Join Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-slate-900 to-indigo-950 text-white">
        <OrbitalAmbient2D />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-teal-300 text-xs font-semibold tracking-wide">
              <Sparkles className="h-3.5 w-3.5" />
              NEXORA · AI-Powered Career, Networking & Recruitment Ecosystem
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              Your Career. Your Network.{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-indigo-300">
                Your Future.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              NEXORA unites <strong className="text-white">LinkedIn-style professional networking</strong>,{" "}
              <strong className="text-white">job discovery</strong>,{" "}
              <strong className="text-white">explainable AI Career Intelligence</strong>, and a complete{" "}
              <strong className="text-white">enterprise Applicant Tracking System (ATS)</strong> in one unified, database-driven platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/register/candidate"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 shadow-lg transition"
              >
                <UserCheck className="h-4 w-4" />
                Register as Candidate / Student
              </Link>
              <Link
                to="/register/company"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-500 shadow-lg transition"
              >
                <Building2 className="h-4 w-4" />
                Register Company & Recruiter Team
              </Link>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/20 transition"
              >
                Browse Open Positions
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>

          {/* 4 Unified Platform Pillars */}
          <div id="overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-14">
            {[
              {
                icon: Globe,
                title: "1. Professional Networking",
                desc: "Share posts with images, videos, PDF/DOCX documents & polls across both candidate & recruiter feeds, connect, join groups, and chat live.",
              },
              {
                icon: Sparkles,
                title: "2. Two-Way SmartMatch AI",
                desc: "Semantic SentenceTransformer + skill taxonomy engine automatically matches candidates to jobs and recruiters to consented talent.",
              },
              {
                icon: Award,
                title: "3. Career AI & Launchpad",
                desc: "AI Resume Parser, Resume Studio PDF export, Skill Gap Navigator, Learning Roadmaps, AI Mock Interviews, and Fresher Challenges.",
              },
              {
                icon: Kanban,
                title: "4. Enterprise Recruiter ATS",
                desc: "Live KPI analytics, 10-stage drag-and-drop Kanban pipeline, interview scheduling & scorecards, approval-gated offers, and audit logs.",
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <PerspectiveTiltCard3D key={item.title} maxTilt={6}>
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.1 + idx * 0.06 }}
                    className="p-5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm space-y-2 h-full"
                  >
                    <FloatingEmblem3D>
                      <div className="h-10 w-10 rounded-xl bg-teal-400/20 text-teal-300 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                    </FloatingEmblem3D>
                    <h2 className="font-bold text-white text-base">{item.title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                  </motion.div>
                </PerspectiveTiltCard3D>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Dual-Role Capability Matrix */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Complete Ecosystem Breakdown
            </p>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
              What You Get on Both Sides of NEXORA
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Switch views below to explore every real, database-backed tool available to Candidates and Recruiters before signing up.
            </p>
          </div>

          <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 border border-slate-200 self-start">
            <button
              type="button"
              onClick={() => setRoleView("CANDIDATE")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                roleView === "CANDIDATE"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserCheck className="h-4 w-4" />
              For Candidates & Freshers
            </button>
            <button
              type="button"
              onClick={() => setRoleView("RECRUITER")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                roleView === "RECRUITER"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-4 w-4" />
              For Recruiters & Companies
            </button>
          </div>
        </div>

        <motion.div
          key={roleView}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {(roleView === "CANDIDATE" ? CANDIDATE_CAPABILITIES : RECRUITER_CAPABILITIES).map(
            (cap) => {
              const Icon = cap.icon;
              return (
                <Card
                  key={cap.title}
                  className="p-5 hover:shadow-md hover:border-indigo-200 transition space-y-2.5"
                >
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{cap.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{cap.desc}</p>
                </Card>
              );
            },
          )}
        </motion.div>

        {/* Side-by-Side Comparison Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4">
          <Card className="p-6 border-teal-200 bg-gradient-to-br from-white to-teal-50/40 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">
                Candidate, Job Seeker, Student & Mentor Roles
              </span>
              <TrendingUp className="h-5 w-5 text-teal-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Build Your Career Passport & Get Discovered</h3>
            <ul className="space-y-2 text-sm text-slate-700">
              {[
                "Create a rich profile & post Photos, Videos, Documents, Polls, and Projects",
                "Receive automatic SmartMatch job alerts tuned to your preferences",
                "Parse PDF/DOCX resumes & run Job-Specific AI Skill Gap checks",
                "Track every application stage, interview schedule, and offer online",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-1" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                to="/register/candidate"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
              >
                Create Candidate Account <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>

          <Card className="p-6 border-indigo-200 bg-gradient-to-br from-white to-indigo-50/40 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                Company Admin, Recruiter, Hiring Manager & Interviewer
              </span>
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Run End-to-End Hiring With Explainable AI</h3>
            <ul className="space-y-2 text-sm text-slate-700">
              {[
                "Publish jobs, collect screening answers, & auto-match top consented talent",
                "Move applicants through a 10-stage Kanban board with audit history",
                "Schedule conflict-checked interviews & collect team scorecards",
                "Share hiring announcements directly to the unified NEXORA feed",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-1" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                to="/register/company"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
              >
                Register Company Workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>
        </div>
      </section>

      {/* Live Public Open Jobs Preview (Real DB Data) */}
      <section id="open-jobs" className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Live Published Openings on NEXORA ({publicJobs?.count ?? 0})
              </h2>
              <p className="text-sm text-slate-500">
                Real active vacancies published by verified companies on this platform.
              </p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
            >
              Explore All Jobs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {jobsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SkeletonBlock className="h-36" />
              <SkeletonBlock className="h-36" />
              <SkeletonBlock className="h-36" />
            </div>
          ) : !(publicJobs?.results ?? []).length ? (
            <Card className="p-8 text-center text-sm text-slate-500">
              No active public jobs are currently listed. Register a company account to publish the first vacancy!
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(publicJobs?.results ?? []).slice(0, 6).map((job: any) => (
                <Link
                  key={job.id}
                  to={`/jobs/${job.slug}`}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-300 hover:shadow-md transition flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-indigo-600">{job.company_name}</p>
                    <h3 className="font-bold text-slate-900 mt-1">{job.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {job.location || "Flexible"} · {job.work_mode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(job.required_skills || []).slice(0, 4).map((s: string) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Media & Fairness Highlights + Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300">
              <Film className="h-4 w-4" />
              Rich LinkedIn-Style Sharing · Explainable AI · Tenant-Isolated Security
            </div>
            <h2 className="text-2xl font-bold">Ready to experience NEXORA?</h2>
            <p className="text-sm text-slate-300">
              Create your Candidate or Company Administrator account, or sign in with the seeded demo credentials.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-100"
            >
              Sign In
            </Link>
            <Link
              to="/register/candidate"
              className="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400"
            >
              Candidate Sign Up
            </Link>
            <Link
              to="/register/company"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-500"
            >
              Company Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
