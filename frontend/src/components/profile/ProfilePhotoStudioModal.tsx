import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import { getApiErrorMessage } from "../../api/client";
import { nexoraApi } from "../../api/nexora";
import { useToast } from "../../context/ToastContext";
import { Button } from "../ui";

export type FrameKey =
  | "NONE"
  | "OPEN_TO_WORK"
  | "HIRING"
  | "STUDENT"
  | "FREELANCE"
  | "MENTOR"
  | "BUILDER";

export const FRAME_PRESETS: Record<
  FrameKey,
  {
    label: string;
    defaultTagline: string;
    ringStart: string;
    ringEnd: string;
    pillCls: string;
    openToWork?: boolean;
    isFresher?: boolean;
  }
> = {
  NONE: {
    label: "Clean (No Frame)",
    defaultTagline: "",
    ringStart: "#64748B",
    ringEnd: "#94A3B8",
    pillCls: "bg-slate-100 text-slate-700 border-slate-200",
  },
  OPEN_TO_WORK: {
    label: "Open to Work",
    defaultTagline: "#OPEN TO WORK",
    ringStart: "#059669",
    ringEnd: "#10B981",
    pillCls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    openToWork: true,
  },
  HIRING: {
    label: "Hiring",
    defaultTagline: "#HIRING",
    ringStart: "#4F46E5",
    ringEnd: "#7C3AED",
    pillCls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  STUDENT: {
    label: "Student / Fresher",
    defaultTagline: "#STUDENT",
    ringStart: "#0284C7",
    ringEnd: "#38BDF8",
    pillCls: "bg-sky-50 text-sky-700 border-sky-200",
    isFresher: true,
  },
  FREELANCE: {
    label: "Open to Freelance",
    defaultTagline: "#FREELANCE",
    ringStart: "#B45309",
    ringEnd: "#D4AF37",
    pillCls: "bg-amber-50 text-amber-800 border-amber-300",
  },
  MENTOR: {
    label: "Career Mentor",
    defaultTagline: "#CAREER MENTOR",
    ringStart: "#0F766E",
    ringEnd: "#14B8A6",
    pillCls: "bg-teal-50 text-teal-700 border-teal-200",
  },
  BUILDER: {
    label: "Building in Public",
    defaultTagline: "#AI BUILDER",
    ringStart: "#BE123C",
    ringEnd: "#F97316",
    pillCls: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const PHOTO_FILTERS = [
  { id: "original", label: "Original", filter: "none" },
  { id: "crisp", label: "Studio Crisp", filter: "contrast(1.12) brightness(1.05) saturate(1.1)" },
  { id: "noir", label: "Midnight Noir", filter: "grayscale(1) contrast(1.25) brightness(1.04)" },
  { id: "golden", label: "Golden Hour", filter: "sepia(0.24) saturate(1.28) contrast(1.06) brightness(1.05)" },
  { id: "indigo", label: "Indigo Luxe", filter: "hue-rotate(8deg) saturate(1.16) contrast(1.1)" },
  { id: "teal", label: "Cyber Teal", filter: "saturate(1.24) contrast(1.12) hue-rotate(-8deg)" },
  { id: "vintage", label: "Warm Film", filter: "sepia(0.35) brightness(0.98) contrast(1.08)" },
] as const;

const STUDIO_BACKDROPS = [
  { id: "none", label: "Natural Photo", c1: "#0B1120", c2: "#1E293B", glow: false },
  { id: "navy", label: "Midnight Navy", c1: "#060A15", c2: "#1E1B4B", glow: true },
  { id: "indigo", label: "Royal Indigo", c1: "#312E81", c2: "#6366F1", glow: true },
  { id: "gold", label: "Champagne Gold", c1: "#78350F", c2: "#D4AF37", glow: true },
  { id: "emerald", label: "Emerald Aura", c1: "#064E3B", c2: "#14B8A6", glow: true },
  { id: "sunset", label: "Sunset Rose", c1: "#881337", c2: "#F97316", glow: true },
  { id: "pearl", label: "Studio Pearl", c1: "#F8FAFC", c2: "#CBD5E1", glow: false },
] as const;

const COVER_PRESETS = [
  {
    id: "midnight",
    label: "Midnight Constellation",
    c1: "#060A15",
    c2: "#1E1B4B",
    c3: "#0F766E",
    accent: "#D4AF37",
  },
  {
    id: "champagne",
    label: "Champagne Executive",
    c1: "#111827",
    c2: "#312E81",
    c3: "#92400E",
    accent: "#E5C878",
  },
  {
    id: "emerald",
    label: "Emerald Horizon",
    c1: "#042F2E",
    c2: "#0F766E",
    c3: "#1E293B",
    accent: "#5EEAD4",
  },
  {
    id: "aurora",
    label: "Aurora Neural Grid",
    c1: "#0B1120",
    c2: "#4338CA",
    c3: "#0D9488",
    accent: "#A5B4FC",
  },
  {
    id: "crimson",
    label: "Executive Noir",
    c1: "#090D16",
    c2: "#1F2937",
    c3: "#4C1D95",
    accent: "#FDE68A",
  },
  {
    id: "slate",
    label: "Architectural Slate",
    c1: "#1E293B",
    c2: "#334155",
    c3: "#0F172A",
    accent: "#38BDF8",
  },
] as const;

interface Props {
  open: boolean;
  initialTab?: "portrait" | "cover";
  initialPhotoUrl?: string | null;
  initialCoverUrl?: string | null;
  fullName: string;
  currentFrame?: string;
  currentTagline?: string;
  onClose: () => void;
  onSaved: (urls: { photoUrl?: string; coverUrl?: string }) => void;
}

function drawCurvedBadgeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number
) {
  if (!text.trim()) return;
  const chars = text.trim().toUpperCase().slice(0, 24).split("");
  const angleStep = Math.min(0.11, 1.55 / Math.max(chars.length, 6));
  const totalSpread = angleStep * (chars.length - 1);
  // Center along bottom arc (PI/2)
  const startAngle = Math.PI / 2 + totalSpread / 2;

  ctx.save();
  ctx.font = `800 ${Math.round(radius * 0.145)}px Inter, "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 4;

  chars.forEach((ch, idx) => {
    const theta = startAngle - idx * angleStep;
    const x = cx + Math.cos(theta) * radius;
    const y = cy + Math.sin(theta) * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(theta - Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

export const ProfilePhotoStudioModal: React.FC<Props> = ({
  open,
  initialTab = "portrait",
  initialPhotoUrl,
  initialCoverUrl,
  fullName,
  currentFrame = "NONE",
  currentTagline = "",
  onClose,
  onSaved,
}) => {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<"portrait" | "cover">(initialTab);
  const [saving, setSaving] = useState(false);

  // Portrait states
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1.05);
  const [rotation, setRotation] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [shape, setShape] = useState<"circle" | "rounded">("circle");
  const [filterId, setFilterId] = useState<string>("original");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [backdropId, setBackdropId] = useState<string>("navy");
  const [frameKey, setFrameKey] = useState<FrameKey>(
    (currentFrame as FrameKey) in FRAME_PRESETS ? (currentFrame as FrameKey) : "NONE"
  );
  const [tagline, setTagline] = useState(
    currentTagline || FRAME_PRESETS[(currentFrame as FrameKey) || "NONE"]?.defaultTagline || ""
  );
  const [burnFrameIntoPhoto, setBurnFrameIntoPhoto] = useState(true);

  // Cover states
  const [coverPresetId, setCoverPresetId] = useState<string>("midnight");
  const [coverImg, setCoverImg] = useState<HTMLImageElement | null>(null);
  const [coverZoom, setCoverZoom] = useState(1.0);
  const [coverHeadline, setCoverHeadline] = useState("");
  const [coverFilterId, setCoverFilterId] = useState<string>("original");

  const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    const fk = (currentFrame as FrameKey) in FRAME_PRESETS ? (currentFrame as FrameKey) : "NONE";
    setFrameKey(fk);
    setTagline(currentTagline || FRAME_PRESETS[fk].defaultTagline);
  }, [currentFrame, currentTagline, open]);

  useEffect(() => {
    if (!open || !initialPhotoUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLoadedImg(img);
    img.src = initialPhotoUrl;
  }, [open, initialPhotoUrl]);

  useEffect(() => {
    if (!open || !initialCoverUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setCoverImg(img);
    img.src = initialCoverUrl;
  }, [open, initialCoverUrl]);

  const handleUploadSource = (e: React.ChangeEvent<HTMLInputElement>, target: "portrait" | "cover") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (target === "portrait") {
          setLoadedImg(img);
          setZoom(1.05);
          setOffsetX(0);
          setOffsetY(0);
          setRotation(0);
        } else {
          setCoverImg(img);
          setCoverZoom(1.0);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const renderPortrait = useCallback(
    (canvas: HTMLCanvasElement | null, size: number) => {
      if (!canvas) return;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;

      // 1. Clip outer avatar shape
      ctx.save();
      ctx.beginPath();
      if (shape === "circle") {
        ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
      } else {
        const r = size * 0.18;
        ctx.roundRect(size * 0.02, size * 0.02, size * 0.96, size * 0.96, r);
      }
      ctx.clip();

      // 2. Backdrop Gradient / Aura
      const bg = STUDIO_BACKDROPS.find((b) => b.id === backdropId) || STUDIO_BACKDROPS[1];
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, bg.c1);
      grad.addColorStop(1, bg.c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      if (bg.glow) {
        const rg = ctx.createRadialGradient(cx, cy * 0.8, size * 0.05, cx, cy, size * 0.55);
        rg.addColorStop(0, "rgba(255,255,255,0.20)");
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, size, size);
      }

      // 3. Draw cropped, zoomed, rotated & filtered user portrait (or creative monogram fallback)
      const baseFilter = PHOTO_FILTERS.find((f) => f.id === filterId)?.filter || "none";
      const composedFilter = `${baseFilter === "none" ? "" : baseFilter} brightness(${brightness}%) contrast(${contrast}%)`.trim();
      ctx.filter = composedFilter || "none";

      if (loadedImg) {
        const minSide = Math.min(loadedImg.width, loadedImg.height) || 1;
        const baseScale = size / minSide;
        const drawW = loadedImg.width * baseScale * zoom;
        const drawH = loadedImg.height * baseScale * zoom;
        ctx.save();
        ctx.translate(cx + offsetX * (size / 320), cy + offsetY * (size / 320));
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(loadedImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      } else {
        ctx.filter = "none";
        ctx.fillStyle = backdropId === "pearl" ? "#1E1B4B" : "#FFFFFF";
        ctx.font = `800 ${Math.round(size * 0.32)}px "Plus Jakarta Sans", Inter, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const initials = (fullName || "NX")
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();
        ctx.fillText(initials || "NX", cx, cy);
      }

      ctx.filter = "none";

      // 4. Optional Curved LinkedIn-style Frame & Tagline Arc
      if (burnFrameIntoPhoto && frameKey !== "NONE") {
        const fp = FRAME_PRESETS[frameKey];
        const ringRadius = size * 0.435;
        const bandWidth = size * 0.088;

        // Subtle outer glowing ring
        const rGrad = ctx.createLinearGradient(0, size, size, 0);
        rGrad.addColorStop(0, fp.ringStart);
        rGrad.addColorStop(1, fp.ringEnd);

        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.465, 0, Math.PI * 2);
        ctx.lineWidth = size * 0.032;
        ctx.strokeStyle = rGrad;
        ctx.stroke();

        // Bottom curved badge ribbon (fade edges nicely)
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, Math.PI * 0.16, Math.PI * 0.84);
        ctx.lineWidth = bandWidth;
        ctx.lineCap = "round";
        ctx.strokeStyle = rGrad;
        ctx.stroke();

        const arcLabel = (tagline || fp.defaultTagline).trim();
        drawCurvedBadgeText(ctx, arcLabel, cx, cy, ringRadius);
      }

      ctx.restore();
    },
    [
      backdropId,
      brightness,
      burnFrameIntoPhoto,
      contrast,
      filterId,
      frameKey,
      fullName,
      loadedImg,
      offsetX,
      offsetY,
      rotation,
      shape,
      tagline,
      zoom,
    ]
  );

  const renderCover = useCallback(
    (canvas: HTMLCanvasElement | null, width: number, height: number) => {
      if (!canvas) return;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const preset = COVER_PRESETS.find((c) => c.id === coverPresetId) || COVER_PRESETS[0];
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, preset.c1);
      bgGrad.addColorStop(0.55, preset.c2);
      bgGrad.addColorStop(1, preset.c3);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      if (coverImg) {
        const filterStr = PHOTO_FILTERS.find((f) => f.id === coverFilterId)?.filter || "none";
        ctx.save();
        ctx.filter = filterStr;
        const scale = Math.max(width / coverImg.width, height / coverImg.height) * coverZoom;
        const dw = coverImg.width * scale;
        const dh = coverImg.height * scale;
        ctx.drawImage(coverImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        ctx.restore();
        ctx.filter = "none";

        // Subtle dark readability scrim
        const scrim = ctx.createLinearGradient(0, 0, width, 0);
        scrim.addColorStop(0, "rgba(6,10,21,0.35)");
        scrim.addColorStop(1, "rgba(6,10,21,0.55)");
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Subtle luxury constellation geometric accents
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(width * (0.2 + i * 0.14), height * (i % 2 === 0 ? 0.35 : 0.72), 48 + i * 16, 0, Math.PI * 2);
          ctx.stroke();
        }
        const glow = ctx.createRadialGradient(width * 0.78, height * 0.25, 10, width * 0.78, height * 0.25, height * 1.1);
        glow.addColorStop(0, `${preset.accent}33`);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      if (coverHeadline.trim()) {
        ctx.save();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 ${Math.round(height * 0.135)}px "Plus Jakarta Sans", Inter, sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,0.55)";
        ctx.shadowBlur = 10;
        ctx.fillText(coverHeadline.trim().slice(0, 56), width - width * 0.04, height * 0.69);
        ctx.fillStyle = preset.accent;
        ctx.font = `600 ${Math.round(height * 0.068)}px Inter, sans-serif`;
        ctx.fillText("NEXORA CAREER PASSPORT", width - width * 0.04, height * 0.49);
        ctx.restore();
      }
    },
    [coverFilterId, coverHeadline, coverImg, coverPresetId, coverZoom]
  );

  useEffect(() => {
    if (open && tab === "portrait") renderPortrait(portraitCanvasRef.current, 320);
  }, [open, tab, renderPortrait]);

  useEffect(() => {
    if (open && tab === "cover") renderCover(coverCanvasRef.current, 700, 130);
  }, [open, tab, renderCover]);

  const handleSavePortrait = async () => {
    setSaving(true);
    try {
      const exportCanvas = document.createElement("canvas");
      renderPortrait(exportCanvas, 640);
      const blob = await new Promise<Blob>((resolve, reject) =>
        exportCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))), "image/png", 0.95)
      );
      const file = new File([blob], "nexora-portrait.png", { type: "image/png" });
      await nexoraApi.uploadPassportPhoto(file);
      const preset = FRAME_PRESETS[frameKey];
      await nexoraApi.updateProfileBranding({
        profile_frame: frameKey,
        profile_tagline: (tagline || preset.defaultTagline).trim().slice(0, 60),
        ...(frameKey === "OPEN_TO_WORK" ? { open_to_work: true } : {}),
        ...(frameKey === "STUDENT" ? { is_fresher: true } : {}),
      });
      const previewUrl = URL.createObjectURL(blob);
      pushToast("Portrait, crop & tagline saved to Career Passport!");
      onSaved({ photoUrl: previewUrl });
      onClose();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Failed to save portrait."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCover = async () => {
    setSaving(true);
    try {
      const exportCanvas = document.createElement("canvas");
      renderCover(exportCanvas, 1400, 260);
      const blob = await new Promise<Blob>((resolve, reject) =>
        exportCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))), "image/png", 0.95)
      );
      const file = new File([blob], "nexora-cover.png", { type: "image/png" });
      await nexoraApi.uploadPassportCover(file);
      const previewUrl = URL.createObjectURL(blob);
      pushToast("Cover backdrop saved to Career Passport!");
      onSaved({ coverUrl: previewUrl });
      onClose();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Failed to save cover backdrop."), "error");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NEXORA Portrait & Banner Studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-charcoal border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-navy-950 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-gold-400" />
            <div>
              <h2 className="text-base font-bold">NEXORA Portrait & Brand Studio</h2>
              <p className="text-[11px] text-slate-300">
                Crop, apply luxury studio filters, customize backgrounds, and add your status frame (#OpenToWork, #Hiring, #Student)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800"
            aria-label="Close studio"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab("portrait")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition ${
              tab === "portrait"
                ? "border-gold-500 text-indigo-700 dark:text-gold-300"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Camera className="h-4 w-4" /> Portrait Studio (Crop · Filters · Frame Tagline)
          </button>
          <button
            type="button"
            onClick={() => setTab("cover")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition ${
              tab === "cover"
                ? "border-gold-500 text-indigo-700 dark:text-gold-300"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ImageIcon className="h-4 w-4" /> Cover Banner Studio
          </button>
        </div>

        {tab === "portrait" ? (
          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-h-[75vh] overflow-y-auto">
            {/* Left Preview & Interactive Drag Crop */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-4">
              <div className="relative rounded-2xl bg-slate-100 dark:bg-navy-900 p-4 border border-slate-200 dark:border-slate-700 flex flex-col items-center">
                <canvas
                  ref={portraitCanvasRef}
                  onPointerDown={(e) => {
                    setDragging(true);
                    dragOrigin.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
                  }}
                  onPointerMove={(e) => {
                    if (!dragging) return;
                    setOffsetX(dragOrigin.current.ox + (e.clientX - dragOrigin.current.x));
                    setOffsetY(dragOrigin.current.oy + (e.clientY - dragOrigin.current.y));
                  }}
                  onPointerUp={() => setDragging(false)}
                  onPointerLeave={() => setDragging(false)}
                  className="h-64 w-64 cursor-grab active:cursor-grabbing touch-none select-none"
                />
                <p className="text-[11px] text-slate-500 mt-2">
                  Drag image inside frame to reposition · Live 640×640 HD output
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2 w-full">
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer hover:bg-indigo-700">
                  <Upload className="h-3.5 w-3.5" /> Upload Your Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadSource(e, "portrait")}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1.05);
                    setRotation(0);
                    setOffsetX(0);
                    setOffsetY(0);
                    setFilterId("original");
                    setBrightness(100);
                    setContrast(100);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Edits
                </button>
              </div>
            </div>

            {/* Right Creative Controls */}
            <div className="lg:col-span-7 space-y-5">
              {/* Crop, Zoom, Rotate & Frame Shape */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-indigo-600" /> Crop, Zoom & Shape
                  </h3>
                  <div className="flex gap-1.5">
                    {(["circle", "rounded"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setShape(s)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                          shape === s ? "bg-navy-900 text-white" : "bg-white border text-slate-600"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1"><ZoomIn className="h-3 w-3" /> Zoom</span>
                      <span>{zoom.toFixed(2)}x</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                      <span>Tilt / Rotate</span>
                      <span className="inline-flex items-center gap-1.5">
                        {rotation}°
                        <button
                          type="button"
                          onClick={() => setRotation((r) => (r + 90) % 360)}
                          className="text-indigo-600 hover:underline inline-flex items-center"
                          title="Rotate 90°"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={rotation > 45 ? 0 : rotation}
                      onChange={(e) => setRotation(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                      <span>Brightness</span>
                      <span>{brightness}%</span>
                    </span>
                    <input
                      type="range"
                      min={75}
                      max={135}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between font-medium text-slate-600 dark:text-slate-300">
                      <span>Contrast</span>
                      <span>{contrast}%</span>
                    </span>
                    <input
                      type="range"
                      min={75}
                      max={145}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </label>
                </div>
              </div>

              {/* Creative Studio Filters */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-gold-500" /> Creative Filters
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {PHOTO_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterId(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        filterId === f.id
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white dark:bg-charcoal border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Studio Backdrops */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-teal-600" /> Backdrop Aura & Canvas Fill
                </h3>
                <div className="flex flex-wrap gap-2">
                  {STUDIO_BACKDROPS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBackdropId(b.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        backdropId === b.id
                          ? "border-gold-500 ring-2 ring-gold-400/40 bg-slate-900 text-white"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-charcoal text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/40 shrink-0"
                        style={{ background: `linear-gradient(135deg, ${b.c1}, ${b.c2})` }}
                      />
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status Frame Ring & Custom Tagline */}
              <div className="p-4 rounded-xl bg-amber-50/40 dark:bg-navy-900/50 border border-gold-200/80 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-gold-300">
                  Portrait Status Frame & Tagline (#OpenToWork · #Hiring · #Student)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(FRAME_PRESETS) as FrameKey[]).map((key) => {
                    const p = FRAME_PRESETS[key];
                    const selected = frameKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setFrameKey(key);
                          setTagline(p.defaultTagline);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                          selected
                            ? "bg-navy-900 text-white border-navy-900"
                            : "bg-white dark:bg-charcoal border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: `linear-gradient(135deg, ${p.ringStart}, ${p.ringEnd})` }}
                        />
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {frameKey !== "NONE" && (
                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Custom Tagline Text
                      </label>
                      <input
                        value={tagline}
                        maxLength={24}
                        onChange={(e) => setTagline(e.target.value)}
                        placeholder="#OPEN TO WORK"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-charcoal text-xs font-semibold"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={burnFrameIntoPhoto}
                        onChange={(e) => setBurnFrameIntoPhoto(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Show curved tagline ring on portrait photo
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Cover Banner Studio Tab */
          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
              <canvas ref={coverCanvasRef} className="w-full h-44 object-cover block" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Designer Cover Themes
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {COVER_PRESETS.map((cp) => (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => {
                        setCoverPresetId(cp.id);
                        setCoverImg(null);
                      }}
                      className={`p-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 ${
                        !coverImg && coverPresetId === cp.id
                          ? "border-gold-500 ring-2 ring-gold-400/40 bg-indigo-50/50"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-md shrink-0"
                        style={{ background: `linear-gradient(135deg, ${cp.c1}, ${cp.c2}, ${cp.c3})` }}
                      />
                      <span className="truncate">{cp.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Or Upload Custom Image & Banner Tagline
                  </h3>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer hover:bg-indigo-700">
                    <Upload className="h-3.5 w-3.5" /> Upload Cover
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadSource(e, "cover")}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Optional Banner Tagline Overlay
                  </label>
                  <input
                    value={coverHeadline}
                    maxLength={56}
                    onChange={(e) => setCoverHeadline(e.target.value)}
                    placeholder="e.g. Full-Stack & AI Engineer · Open to Opportunities"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                  />
                </div>

                {coverImg && (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Zoom ({coverZoom.toFixed(2)}x)</span>
                      <input
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={coverZoom}
                        onChange={(e) => setCoverZoom(Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Filter</span>
                      <select
                        value={coverFilterId}
                        onChange={(e) => setCoverFilterId(e.target.value)}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                      >
                        {PHOTO_FILTERS.map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-navy-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {tab === "portrait" ? (
            <Button variant="gold" size="sm" disabled={saving} onClick={handleSavePortrait}>
              <Check className="h-4 w-4" /> {saving ? "Saving Portrait..." : "Save Portrait & Frame"}
            </Button>
          ) : (
            <Button variant="gold" size="sm" disabled={saving} onClick={handleSaveCover}>
              <Check className="h-4 w-4" /> {saving ? "Saving Cover..." : "Save Cover Backdrop"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
