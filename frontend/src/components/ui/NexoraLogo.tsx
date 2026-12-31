import React from "react";

export const NexoraLogo: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => (
  <div className="inline-flex items-center gap-2.5 select-none">
    <svg
      width="34"
      height="34"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" fill="url(#nexoraGrad)" />
      <path
        d="M10 25V11L18 20L26 11V25"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="11" r="2.2" fill="#5EEAD4" />
      <circle cx="26" cy="11" r="2.2" fill="#5EEAD4" />
      <circle cx="18" cy="20" r="2.2" fill="white" />
      <defs>
        <linearGradient id="nexoraGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#0D9488" />
        </linearGradient>
      </defs>
    </svg>
    {!compact && (
      <div className="leading-none">
        <span
          className={`font-display font-extrabold text-lg tracking-tight ${
            light ? "text-white" : "text-navy-900 dark:text-white"
          }`}
        >
          NEXORA
        </span>
        <span
          className={`block text-[10px] font-semibold tracking-wide mt-0.5 ${
            light ? "text-teal-300" : "text-teal-700 dark:text-teal-300"
          }`}
        >
          Career · Network · AI
        </span>
      </div>
    )}
  </div>
);
