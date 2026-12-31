import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, X } from "lucide-react";

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-charcoal rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)] transition-colors ${className}`}
  >
    {children}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary" | "gold" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
  }
> = ({ variant = "primary", size = "md", className = "", children, ...props }) => {
  const variants = {
    primary:
      "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm border border-transparent",
    secondary:
      "bg-white dark:bg-navy-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-navy-700",
    gold:
      "bg-gradient-to-r from-gold-500 to-gold-400 text-navy-950 hover:brightness-105 shadow-sm border border-gold-300/40 font-bold",
    ghost:
      "bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 border border-transparent",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 shadow-sm border border-transparent",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2 text-sm rounded-xl",
    lg: "px-5 py-2.5 text-sm rounded-xl",
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
};

export const InputField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }
> = ({ label, hint, className = "", ...props }) => (
  <div className="space-y-1">
    {label && (
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>
    )}
    <input
      {...props}
      className={`w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-navy-900 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-gold-400 focus:border-gold-400 focus:outline-none transition ${className}`}
    />
    {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
  </div>
);

export const SelectField: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className = "", children, ...props }) => (
  <div className="space-y-1">
    {label && (
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>
    )}
    <select
      {...props}
      className={`w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-navy-900 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-gold-400 focus:outline-none transition ${className}`}
    >
      {children}
    </select>
  </div>
);

export const TextareaField: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label?: string;
    maxChars?: number;
    currentLength?: number;
  }
> = ({ label, maxChars, currentLength, className = "", ...props }) => (
  <div className="space-y-1">
    {(label || maxChars !== undefined) && (
      <div className="flex items-center justify-between">
        {label && (
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {label}
          </label>
        )}
        {maxChars !== undefined && (
          <span className="text-[11px] text-slate-400">
            {currentLength ?? 0}/{maxChars}
          </span>
        )}
      </div>
    )}
    <textarea
      {...props}
      className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-navy-900 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-gold-400 focus:outline-none transition ${className}`}
    />
  </div>
);

export const SkillBadge: React.FC<{
  label: string;
  tone?: "neutral" | "matched" | "missing" | "gold";
  onClick?: () => void;
}> = ({ label, tone = "neutral", onClick }) => {
  const tones = {
    neutral:
      "bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700",
    matched:
      "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    missing:
      "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    gold:
      "bg-gold-50 dark:bg-gold-500/10 text-gold-600 dark:text-gold-300 border-gold-300/60 dark:border-gold-500/30",
  };
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${tones[tone]} ${
        onClick ? "hover:brightness-95 cursor-pointer" : ""
      }`}
    >
      {label}
    </Tag>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  label?: string;
  accent?: "indigo" | "gold" | "teal";
}> = ({ value, label, accent = "indigo" }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const fill =
    accent === "gold"
      ? "bg-gradient-to-r from-gold-500 to-gold-300"
      : accent === "teal"
      ? "bg-gradient-to-r from-teal-600 to-emerald-400"
      : "bg-gradient-to-r from-indigo-600 to-teal-500";
  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex justify-between text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
          <span className="font-bold text-slate-900 dark:text-white">{clamped}%</span>
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-navy-800 overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${fill}`}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </div>
    </div>
  );
};

export const TabsBar: React.FC<{
  tabs: { id: string; label: string; icon?: React.ComponentType<{ className?: string }> }[];
  activeTab: string;
  onChange: (id: string) => void;
}> = ({ tabs, activeTab, onChange }) => (
  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
    {tabs.map((t) => {
      const Icon = t.icon;
      const active = activeTab === t.id;
      return (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            active
              ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow-sm"
              : "bg-white dark:bg-charcoal text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-navy-800"
          }`}
        >
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
          {t.label}
        </button>
      );
    })}
  </div>
);

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex justify-end">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
        />
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="relative z-10 w-full max-w-md bg-white dark:bg-charcoal border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  HIRED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-teal-50 text-teal-700 border-teal-200",
  SHORTLISTED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  SELECTED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  SENT: "bg-sky-50 text-sky-700 border-sky-200",
  OFFER_SENT: "bg-sky-50 text-sky-700 border-sky-200",
  INTERVIEW_SCHEDULED: "bg-violet-50 text-violet-700 border-violet-200",
  SCHEDULED: "bg-violet-50 text-violet-700 border-violet-200",
  UNDER_REVIEW: "bg-amber-50 text-amber-700 border-amber-200",
  SCREENING: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  PROCESSING: "bg-amber-50 text-amber-700 border-amber-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  SUPPRESSED: "bg-slate-100 text-slate-600 border-slate-300",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
  ARCHIVED: "bg-slate-100 text-slate-500 border-slate-200",
  WITHDRAWN: "bg-slate-100 text-slate-600 border-slate-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const style = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = "h-24 w-full" }) => (
  <div className={`animate-pulse bg-slate-200/80 dark:bg-navy-800 rounded-2xl ${className}`} />
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-white dark:bg-charcoal rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
    <div className="p-3 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-500 mb-3">
      <Inbox className="h-6 w-6" />
    </div>
    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="text-sm text-slate-500 max-w-md mt-1">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 text-rose-800 dark:text-rose-200 text-sm">
      <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        onClick={onRetry}
        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
      >
        Retry
      </button>
    )}
  </div>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = "Confirm", danger = false, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="bg-white dark:bg-charcoal rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white ${
              danger ? "bg-rose-600 hover:bg-rose-700" : "bg-brand-600 hover:bg-brand-700"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const PaginationBar: React.FC<{
  page: number;
  count: number;
  pageSize?: number;
  onPageChange: (next: number) => void;
}> = ({ page, count, pageSize = 20, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 text-sm text-slate-600 dark:text-slate-300">
      <span>
        Page {page} of {totalPages} ({count} total)
      </span>
      <div className="flex items-center gap-2">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal disabled:opacity-40 hover:bg-slate-50"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal disabled:opacity-40 hover:bg-slate-50"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
