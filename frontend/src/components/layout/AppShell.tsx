import React, { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "framer-motion";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FileCheck2,
  FileText,
  Flag,
  Gamepad2,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Rocket,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { notificationsApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useAppStore } from "../../store/useAppStore";
import { MEMBER_ROLE_CODES, RECRUITER_ROLE_CODES, type RoleCode } from "../../types";
import { Drawer } from "../ui";
import { NotificationCard } from "../ui/LuxuryCards";
import { NexoraLogo } from "../ui/NexoraLogo";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: RoleCode[];
  section: string;
}

const ALL_ROLES: RoleCode[] = [...MEMBER_ROLE_CODES, ...RECRUITER_ROLE_CODES];

const NAV_ITEMS: NavItem[] = [
  // Primary Dashboard FIRST in Every Portal
  { to: "/candidate/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: MEMBER_ROLE_CODES, section: "Main" },
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: RECRUITER_ROLE_CODES, section: "Main" },

  // Unified NEXORA Ecosystem
  { to: "/network", label: "Network", icon: Users, roles: ALL_ROLES, section: "Ecosystem" },
  { to: "/discover", label: "Discover", icon: Compass, roles: ALL_ROLES, section: "Ecosystem" },
  { to: "/messages", label: "Messages", icon: MessageSquare, roles: ALL_ROLES, section: "Ecosystem" },

  // Talent / Career AI / Launchpad
  { to: "/candidate/jobs", label: "Jobs", icon: Briefcase, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/smartmatch", label: "SmartMatch AI", icon: Sparkles, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/career-ai", label: "Career AI", icon: Sparkles, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/launchpad", label: "Fresher Launchpad", icon: Rocket, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/candidate/games", label: "Brain Games", icon: Gamepad2, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/candidate/applications", label: "My Applications", icon: ClipboardList, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/candidate/resumes", label: "Resumes & Studio", icon: FileText, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/candidate/interviews", label: "Interviews", icon: Calendar, roles: MEMBER_ROLE_CODES, section: "Career" },
  { to: "/profile", label: "Career Passport", icon: UserCheck, roles: ALL_ROLES, section: "Career" },

  // Recruiter Studio & ATS
  { to: "/app/jobs", label: "Manage Jobs", icon: Briefcase, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/pipeline", label: "Hiring Pipeline", icon: Kanban, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/applications", label: "Applications", icon: ClipboardList, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/candidates", label: "Candidates & Pools", icon: Users, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/smartmatch", label: "SmartMatch Talent", icon: Sparkles, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/matching", label: "AI Matching", icon: Sparkles, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/interviews", label: "Interviews", icon: Calendar, roles: RECRUITER_ROLE_CODES, section: "Recruiter Studio" },
  { to: "/app/offers", label: "Offers", icon: FileCheck2, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/reports", label: "Analytics", icon: BarChart3, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER", "HIRING_MANAGER"], section: "Recruiter Studio" },
  { to: "/app/company", label: "Company & Team", icon: Building2, roles: ["SUPER_ADMIN", "COMPANY_ADMIN", "RECRUITER"], section: "Recruiter Studio" },

  // Admin & Moderation
  { to: "/app/admin", label: "Admin Console", icon: ShieldCheck, roles: ["SUPER_ADMIN", "COMPANY_ADMIN"], section: "Admin" },
  { to: "/app/moderation", label: "Moderation", icon: Flag, roles: ["SUPER_ADMIN"], section: "Admin" },
  { to: "/app/audit", label: "Audit Logs", icon: ShieldCheck, roles: ["SUPER_ADMIN", "COMPANY_ADMIN"], section: "Admin" },
  { to: "/app/settings", label: "Settings", icon: Settings, roles: ["SUPER_ADMIN", "COMPANY_ADMIN"], section: "Admin" },
];

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const {
    sidebarCollapsed: collapsed,
    toggleSidebar,
    theme,
    toggleTheme,
    notifDrawerOpen,
    setNotifDrawerOpen,
  } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const { data: notifData } = useQuery({
    queryKey: ["notifications-badge"],
    queryFn: () => notificationsApi.list().then((r) => r.data),
    enabled: !!user,
    refetchInterval: 30000,
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notifications-badge"] });
      pushToast("All notifications marked as read.");
    },
  });

  const notifications = notifData?.results ?? [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  if (!user) return null;

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role_code));
  const breadcrumbs = location.pathname
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    if (MEMBER_ROLE_CODES.includes(user.role_code)) {
      navigate(`/candidate/jobs?q=${encodeURIComponent(globalSearch)}`);
    } else {
      navigate(`/app/candidates?q=${encodeURIComponent(globalSearch)}`);
    }
  };

  const isMember = MEMBER_ROLE_CODES.includes(user.role_code);
  const notifRoute = isMember ? "/candidate/notifications" : "/app/notifications";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex bg-slate-50 dark:bg-obsidian overflow-x-hidden">
        {mobileOpen && (
          <div
            className="fixed inset-0 z-30 bg-navy-950/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Midnight Navy Luxury Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-navy-950 text-slate-200 border-r border-slate-800/80 transition-all duration-200 lg:static shrink-0 ${
            collapsed ? "w-20" : "w-64"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80">
            <Link to="/" aria-label="NEXORA Home Showcase">
              <NexoraLogo compact={collapsed} light />
            </Link>
            <button
              onClick={toggleSidebar}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-gold-300 hover:bg-navy-800 transition"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive ? "text-white" : "text-slate-300 hover:bg-navy-800/80 hover:text-white"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="nexora-active-nav"
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-600/90 to-navy-800 border-l-2 border-gold-400 shadow-sm"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      )}
                      <Icon className={`h-4 w-4 shrink-0 relative z-10 ${isActive ? "text-gold-300" : ""}`} />
                      {!collapsed && <span className="truncate relative z-10">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-800/80">
            <button
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Glass Header */}
          <header className="h-16 bg-white/90 dark:bg-charcoal/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-20">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-500 truncate">
                {breadcrumbs.map((b, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <span>/</span>}
                    <span className={i === breadcrumbs.length - 1 ? "text-slate-900 dark:text-white font-semibold" : ""}>
                      {b}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search jobs, skills, companies, or members..."
                  className="w-full pl-9 pr-4 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
                />
              </div>
            </form>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Theme Mode Switcher */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-gold-300 hover:bg-slate-100 dark:hover:bg-navy-800 transition"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notification Drawer Trigger */}
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(true)}
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800 transition"
                aria-label="Open notifications drawer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* User Profile Dropdown */}
              <div className="relative pl-2 border-l border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className="flex items-center gap-2.5 text-left rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-navy-800 transition"
                >
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-navy-900 via-indigo-600 to-gold-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {user.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="hidden sm:block leading-tight max-w-[160px]">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {user.full_name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {user.role_code.replace(/_/g, " ")}
                      {user.company_name ? ` · ${user.company_name}` : ""}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden sm:block" />
                </button>

                {userMenuOpen && (
                  <div
                    onMouseLeave={() => setUserMenuOpen(false)}
                    className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-charcoal border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-50 text-sm"
                  >
                    <Link
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
                    >
                      <UserCheck className="h-4 w-4 text-indigo-600" /> Career Passport & Posts
                    </Link>
                    {isMember && (
                      <Link
                        to="/candidate/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
                      >
                        <FileText className="h-4 w-4 text-gold-500" /> Edit Full Profile Builder
                      </Link>
                    )}
                    <Link
                      to={notifRoute}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
                    >
                      <Bell className="h-4 w-4 text-teal-600" /> Notification & SMS Center
                    </Link>
                    {isMember && (
                      <Link
                        to="/candidate/privacy"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
                      >
                        <Shield className="h-4 w-4 text-emerald-600" /> Privacy & Consent
                      </Link>
                    )}
                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await logout();
                        navigate("/login");
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Live Notification Center Drawer */}
      <Drawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        title={`Notification Center (${unreadCount} unread)`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              to={notifRoute}
              onClick={() => setNotifDrawerOpen(false)}
              className="text-xs font-semibold text-indigo-600 dark:text-gold-300 hover:underline"
            >
              Open Full Preferences & Delivery Logs →
            </Link>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          {!notifications.length ? (
            <p className="text-sm text-slate-500 py-8 text-center">You're all caught up!</p>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 12).map((n) => (
                <NotificationCard
                  key={n.id}
                  category={n.category}
                  title={n.title}
                  message={n.message}
                  timestamp={n.created_at}
                  isRead={n.is_read}
                  onMarkRead={async () => {
                    await notificationsApi.markRead(n.id);
                    qc.invalidateQueries({ queryKey: ["notifications"] });
                    qc.invalidateQueries({ queryKey: ["notifications-badge"] });
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </MotionConfig>
  );
};
