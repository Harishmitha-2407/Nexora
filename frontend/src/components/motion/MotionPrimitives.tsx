import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import gsap from "gsap";

export const PageTransition: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = "", onClick }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      whileHover={reduced ? undefined : { y: -2 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      onClick={onClick}
      className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}
    >
      {children}
    </motion.div>
  );
};

export const CountUpNumber: React.FC<{ value: number; suffix?: string }> = ({
  value,
  suffix = "",
}) => {
  const elRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      if (elRef.current) elRef.current.textContent = `${value}${suffix}`;
      return;
    }
    const target = { val: 0 };
    const ctx = gsap.context(() => {
      gsap.to(target, {
        val: value,
        duration: 0.7,
        ease: "power2.out",
        onUpdate: () => {
          if (elRef.current) {
            elRef.current.textContent = `${Math.round(target.val)}${suffix}`;
          }
        },
      });
    });
    return () => ctx.revert();
  }, [value, suffix, reduced]);

  return (
    <span ref={elRef}>
      {value}
      {suffix}
    </span>
  );
};

/* ==================== 1D LINEAR ANIMATION PRIMITIVES ==================== */

/**
 * 1D Linear Progress Beam: animates scaleX along a single axis with a traveling metallic gleam.
 */
export const LinearProgressBeam: React.FC<{
  percent: number;
  tone?: "gold" | "indigo" | "emerald" | "amber";
  heightClass?: string;
  className?: string;
}> = ({ percent, tone = "gold", heightClass = "h-2.5", className = "" }) => {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, percent));
  const fillPalette = {
    gold: "from-amber-400 via-gold-400 to-amber-500",
    indigo: "from-indigo-500 via-brand-500 to-teal-400",
    emerald: "from-emerald-400 via-teal-400 to-emerald-600",
    amber: "from-orange-400 via-amber-500 to-rose-500",
  }[tone];

  return (
    <div
      className={`relative w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800 ${heightClass} ${className}`}
    >
      <motion.div
        initial={reduced ? { width: `${clamped}%` } : { width: "0%" }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className={`relative h-full rounded-full bg-gradient-to-r ${fillPalette}`}
      >
        {!reduced && clamped > 0 && (
          <motion.span
            aria-hidden
            animate={{ x: ["-100%", "220%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "linear", repeatDelay: 0.8 }}
            className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
          />
        )}
      </motion.div>
    </div>
  );
};

/* ==================== 2D PLANAR ANIMATION PRIMITIVES ==================== */

/**
 * 2D Orbital Ambient Backdrop: smooth X+Y planar GPU-accelerated luxury glow for dark hero panels.
 */
export const OrbitalAmbient2D: React.FC<{ className?: string }> = ({ className = "" }) => {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <motion.div
        animate={{ x: [0, 36, -18, 0], y: [0, -24, 18, 0], scale: [1, 1.08, 0.96, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-20 -right-16 h-64 w-64 rounded-full bg-teal-400/20 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, -28, 22, 0], y: [0, 22, -16, 0], scale: [1, 0.94, 1.07, 1] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, 20, -20, 0], y: [0, 14, -14, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/3 left-1/2 h-40 w-40 rounded-full bg-amber-400/10 blur-2xl"
      />
    </div>
  );
};

/**
 * 2D Stagger Reveal Item: planar X/Y spring entrance for lists and grid tiles.
 */
export const StaggerItem2D: React.FC<{
  children: React.ReactNode;
  index?: number;
  className?: string;
}> = ({ children, index = 0, className = "" }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, x: -10, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.35), ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * 2D Pulse Beacon: expanding XY concentric status halo for active streaks & live indicators.
 */
export const PulseBeacon2D: React.FC<{
  color?: "emerald" | "amber" | "gold";
  className?: string;
}> = ({ color = "emerald", className = "" }) => {
  const reduced = useReducedMotion();
  const palette = {
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    gold: "bg-gold-400",
  }[color];
  return (
    <span className={`relative inline-flex h-2.5 w-2.5 shrink-0 ${className}`}>
      {!reduced && (
        <motion.span
          animate={{ scale: [1, 2.1], opacity: [0.75, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
          className={`absolute inset-0 rounded-full ${palette}`}
        />
      )}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${palette}`} />
    </span>
  );
};

/* ==================== 3D PERSPECTIVE & DEPTH PRIMITIVES ==================== */

/**
 * 3D Perspective Tilt Card: real mouse-tracking 3D spatial tilt (rotateX / rotateY + glare)
 * using CSS perspective(1000px) & transform-style: preserve-3d.
 */
export const PerspectiveTiltCard3D: React.FC<{
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}> = ({ children, className = "", maxTilt = 7 }) => {
  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 2 * maxTilt,
      ry: (px - 0.5) * 2 * maxTilt,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div style={{ perspective: "1000px" }} className="h-full">
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        animate={
          reduced
            ? undefined
            : {
                rotateX: tilt.rx,
                rotateY: tilt.ry,
                scale: tilt.active ? 1.015 : 1,
              }
        }
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        style={{ transformStyle: "preserve-3d" }}
        className={`relative h-full will-change-transform ${className}`}
      >
        {tilt.active && !reduced && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.16), transparent 60%)`,
            }}
          />
        )}
        {children}
      </motion.div>
    </div>
  );
};

/**
 * 3D Floating Emblem: subtle continuous 3D rotateY + vertical levitation for badges, crowns, and flames.
 */
export const FloatingEmblem3D: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <div style={{ perspective: "700px" }} className={`inline-flex ${className}`}>
      <motion.div
        animate={{
          y: [0, -5, 0],
          rotateY: [-10, 10, -10],
          rotateX: [4, -4, 4],
        }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};
