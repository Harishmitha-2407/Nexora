import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  BarChart2,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Film,
  Flag,
  FolderGit2,
  Globe,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  MessageCircle,
  Paperclip,
  Plus,
  Repeat2,
  Send,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { candidatesApi, jobsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { nexoraApi } from "../../api/nexora";
import { Card, EmptyState, SkeletonBlock } from "../ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useAppStore } from "../../store/useAppStore";
import { MEMBER_ROLE_CODES } from "../../types";

const REACTION_OPTIONS = [
  { kind: "LIKE", label: "Like", icon: ThumbsUp, color: "text-indigo-600" },
  { kind: "CELEBRATE", label: "Celebrate", icon: Award, color: "text-emerald-600" },
  { kind: "SUPPORT", label: "Support", icon: Heart, color: "text-rose-600" },
  { kind: "INSIGHTFUL", label: "Insightful", icon: Lightbulb, color: "text-amber-600" },
  { kind: "LOVE", label: "Love", icon: Sparkles, color: "text-pink-600" },
] as const;

export const AuthenticatedPostMedia: React.FC<{
  item: { id: string; media_type: string; filename: string; url: string };
}> = ({ item }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    nexoraApi
      .fetchMediaBlob(item.url)
      .then((res) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(res.data);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item.url]);

  if (failed) {
    return (
      <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
        Attachment unavailable: {item.filename}
      </div>
    );
  }

  if (!blobUrl) {
    return <SkeletonBlock className="h-44 w-full" />;
  }

  if (item.media_type === "IMAGE") {
    return (
      <a href={blobUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        <img
          src={blobUrl}
          alt={item.filename}
          className="w-full max-h-96 object-cover hover:scale-[1.01] transition"
        />
      </a>
    );
  }

  if (item.media_type === "VIDEO") {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
        <video src={blobUrl} controls className="w-full max-h-96" preload="metadata" />
        <div className="px-3 py-1.5 text-[11px] text-slate-300 bg-slate-900 flex items-center justify-between">
          <span>{item.filename}</span>
          <a href={blobUrl} download={item.filename} className="text-teal-300 hover:underline">
            Download
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{item.filename}</p>
          <p className="text-[11px] text-slate-500">Document Attachment</p>
        </div>
      </div>
      <a
        href={blobUrl}
        download={item.filename}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0"
      >
        <Download className="h-3.5 w-3.5" /> Open / Save
      </a>
    </div>
  );
};

interface SelectedMediaFile {
  file: File;
  kind: "IMAGE" | "VIDEO" | "DOCUMENT";
  previewUrl?: string;
}

export const LinkedInPostComposer: React.FC<{
  title?: string;
  compact?: boolean;
  onPublished?: () => void;
}> = ({ title, compact = false, onPublished }) => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const [expanded, setExpanded] = useState(!compact);
  const [postType, setPostType] = useState<
    "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "POLL" | "JOB_SHARE" | "PROJECT"
  >("TEXT");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "CONNECTIONS">("PUBLIC");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<SelectedMediaFile[]>([]);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const { data: publicJobs } = useQuery({
    queryKey: ["composer-public-jobs"],
    queryFn: () => jobsApi.publicList().then((r) => r.data.results ?? []),
    enabled: postType === "JOB_SHARE",
  });

  const { data: myProfile } = useQuery({
    queryKey: ["composer-my-projects"],
    queryFn: () => candidatesApi.me().then((r) => r.data),
    enabled: postType === "PROJECT",
  });

  useEffect(() => {
    return () => {
      attachedFiles.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, [attachedFiles]);

  const handleFilesSelected = (
    files: FileList | null,
    kind: "IMAGE" | "VIDEO" | "DOCUMENT",
  ) => {
    if (!files || files.length === 0) return;
    setExpanded(true);
    setPostType(kind);
    const items: SelectedMediaFile[] = Array.from(files).map((file) => ({
      file,
      kind,
      previewUrl: kind === "IMAGE" || kind === "VIDEO" ? URL.createObjectURL(file) : undefined,
    }));
    setAttachedFiles((prev) => [...prev, ...items]);
  };

  const removeAttachment = (idx: number) => {
    setAttachedFiles((prev) => {
      const target = prev[idx];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const publishMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        post_type: postType,
        content: content.trim() || "Shared an update on NEXORA.",
        visibility,
      };
      if (postType === "POLL") {
        payload.poll_option_texts = pollOptions.map((o) => o.trim()).filter(Boolean);
      }
      if (postType === "JOB_SHARE" && selectedJobId) {
        payload.job = selectedJobId;
      }
      if (postType === "PROJECT" && selectedProjectId) {
        payload.project = selectedProjectId;
      }

      const created = await nexoraApi.createPost(payload);
      const postId = created.data.id;

      for (const item of attachedFiles) {
        await nexoraApi.uploadPostMedia(postId, item.file);
      }
      return created.data;
    },
    onSuccess: () => {
      setContent("");
      setPollOptions(["", ""]);
      setSelectedJobId("");
      setSelectedProjectId("");
      attachedFiles.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
      setAttachedFiles([]);
      setPostType("TEXT");
      qc.invalidateQueries({ queryKey: ["social-feed"] });
      qc.invalidateQueries({ queryKey: ["profile-posts"] });
      qc.invalidateQueries({ queryKey: ["trending-hashtags"] });
      pushToast("Update published across NEXORA!");
      onPublished?.();
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  const canSubmit =
    (content.trim().length > 0 || attachedFiles.length > 0 || (postType === "JOB_SHARE" && !!selectedJobId)) &&
    !publishMutation.isPending;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3.5">
      {title && <h2 className="text-base font-bold text-slate-900">{title}</h2>}

      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-full bg-gradient-to-br from-indigo-600 to-teal-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
          {String(user?.full_name || "NX").slice(0, 2).toUpperCase()}
        </div>

        <div className="flex-1 space-y-2.5">
          {!expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="w-full text-left px-4 py-3 rounded-full border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm text-slate-600 font-medium transition"
            >
              Start a post — share career milestones, hiring updates, images, videos, or documents...
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{user?.full_name}</p>
                  <p className="text-[11px] text-slate-500">
                    {String(user?.role_code || "").replace(/_/g, " ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as "PUBLIC" | "CONNECTIONS")}
                    className="inline-flex items-center px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                    aria-label="Post visibility"
                  >
                    <option value="PUBLIC">Anyone (Recruiters & Candidates)</option>
                    <option value="CONNECTIONS">Connections Only</option>
                  </select>
                </div>
              </div>

              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What do you want to share? Add #hashtags like #Hiring #Python #CareerGrowth..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </>
          )}
        </div>
      </div>

      {/* Media Previews */}
      {attachedFiles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {attachedFiles.map((item, idx) => (
            <div
              key={`${item.file.name}-${idx}`}
              className="relative rounded-xl border border-slate-200 bg-slate-50 p-2.5 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => removeAttachment(idx)}
                className="absolute top-2 right-2 z-10 p-1 rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                aria-label="Remove attachment"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              {item.kind === "IMAGE" && item.previewUrl && (
                <img src={item.previewUrl} alt={item.file.name} className="w-full h-36 object-cover rounded-lg" />
              )}
              {item.kind === "VIDEO" && item.previewUrl && (
                <video src={item.previewUrl} controls className="w-full h-36 rounded-lg bg-black" />
              )}
              <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-700 font-medium truncate">
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="truncate">{item.file.name}</span>
                <span className="text-[10px] text-slate-400 shrink-0">
                  ({Math.max(1, Math.round(item.file.size / 1024))} KB)
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Poll Options */}
      {expanded && postType === "POLL" && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Poll Options</span>
            <button type="button" onClick={() => setPostType("TEXT")} className="text-slate-400 hover:text-slate-700">
              Remove Poll
            </button>
          </div>
          {pollOptions.map((opt, idx) => (
            <input
              key={idx}
              value={opt}
              onChange={(e) =>
                setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
              }
              placeholder={`Option ${idx + 1}`}
              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm"
            />
          ))}
          {pollOptions.length < 4 && (
            <button
              type="button"
              onClick={() => setPollOptions((p) => [...p, ""])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add option
            </button>
          )}
        </div>
      )}

      {/* Attach Job Selector */}
      {expanded && postType === "JOB_SHARE" && (
        <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
            <span>Attach Open Job Announcement</span>
            <button type="button" onClick={() => setPostType("TEXT")} className="text-slate-500 hover:text-slate-800">
              Clear
            </button>
          </div>
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white text-sm"
          >
            <option value="">Select a published job...</option>
            {(publicJobs ?? []).map((j: any) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.company_name} ({j.location || "Flexible"})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Attach Project Selector */}
      {expanded && postType === "PROJECT" && (
        <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-teal-900">
            <span>Showcase a Portfolio Project</span>
            <button type="button" onClick={() => setPostType("TEXT")} className="text-slate-500 hover:text-slate-800">
              Clear
            </button>
          </div>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-teal-200 bg-white text-sm"
          >
            <option value="">Select a project from your Career Passport...</option>
            {(myProfile?.projects ?? []).map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.gif,image/*"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files, "IMAGE");
          e.target.value = "";
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept=".mp4,.webm,.mov,video/*"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files, "VIDEO");
          e.target.value = "";
        }}
      />
      <input
        ref={docInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files, "DOCUMENT");
          e.target.value = "";
        }}
      />

      {/* LinkedIn-Style Format Action Bar */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-700 transition"
          >
            <ImageIcon className="h-4 w-4 text-sky-600" /> Photo
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition"
          >
            <Film className="h-4 w-4 text-emerald-600" /> Video
          </button>
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 transition"
          >
            <FileText className="h-4 w-4 text-amber-600" /> Document
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              setPostType("POLL");
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              postType === "POLL"
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            }`}
          >
            <BarChart2 className="h-4 w-4 text-indigo-600" /> Poll
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              setPostType("JOB_SHARE");
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              postType === "JOB_SHARE"
                ? "bg-violet-50 text-violet-700"
                : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
            }`}
          >
            <Briefcase className="h-4 w-4 text-violet-600" /> Share Job
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              setPostType("PROJECT");
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              postType === "PROJECT"
                ? "bg-teal-50 text-teal-700"
                : "text-slate-700 hover:bg-teal-50 hover:text-teal-700"
            }`}
          >
            <FolderGit2 className="h-4 w-4 text-teal-600" /> Project
          </button>
        </div>

        {expanded && (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => publishMutation.mutate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition"
          >
            <Send className="h-3.5 w-3.5" />
            {publishMutation.isPending ? "Publishing..." : "Post"}
          </button>
        )}
      </div>
    </div>
  );
};

export const LinkedInPostCard: React.FC<{ post: any; onHashtagClick?: (tag: string) => void }> = ({
  post,
  onHashtagClick,
}) => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [commentText, setCommentText] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsList, setCommentsList] = useState<any[] | null>(null);
  const [showReactions, setShowReactions] = useState(false);

  const loadComments = async () => {
    if (commentsOpen) {
      setCommentsOpen(false);
      return;
    }
    const resp = await nexoraApi.comments(post.id);
    setCommentsList(resp.data);
    setCommentsOpen(true);
  };

  const invalidateFeeds = () => {
    qc.invalidateQueries({ queryKey: ["social-feed"] });
    qc.invalidateQueries({ queryKey: ["profile-posts"] });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 hover:border-slate-300 transition"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/u/${post.author}`}
            className="h-11 w-11 rounded-full bg-gradient-to-br from-indigo-600 to-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0"
          >
            {String(post.author_name || "NX").slice(0, 2).toUpperCase()}
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={`/u/${post.author}`} className="font-bold text-slate-900 text-sm hover:text-indigo-600 truncate">
                {post.author_name}
              </Link>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                {String(post.author_role || "").replace(/_/g, " ")}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              {post.author_headline}
            </p>
            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
              <span>{new Date(post.created_at).toLocaleString()}</span>
              <span>·</span>
              {post.visibility === "PUBLIC" ? (
                <Globe className="h-3 w-3 inline" />
              ) : (
                <Users className="h-3 w-3 inline" />
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {post.author === user?.id && (
            <button
              onClick={async () => {
                await nexoraApi.deletePost(post.id);
                invalidateFeeds();
                pushToast("Post deleted.", "info");
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              aria-label="Delete post"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={async () => {
              await nexoraApi.fileReport({
                target_type: "POST",
                target_id: post.id,
                reason: "Reported from feed",
              });
              pushToast("Report submitted to moderation.", "info");
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
            aria-label="Report post"
          >
            <Flag className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body Text */}
      <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">{post.content}</p>

      {/* Hashtags */}
      {post.hashtags_list?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.hashtags_list.map((tag: string) => (
            <button
              key={tag}
              onClick={() => onHashtagClick?.(tag)}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Uploaded Media (Images / Videos / Documents) */}
      {post.media_items?.length > 0 && (
        <div className="space-y-2.5 pt-1">
          {post.media_items.map((item: any) => (
            <AuthenticatedPostMedia key={item.id} item={item} />
          ))}
        </div>
      )}

      {/* Attached Job Card */}
      {post.job && post.job_title && (
        <Link
          to={`/jobs/${post.job_slug}`}
          className="block p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Featured Opening
              </p>
              <p className="font-bold text-slate-900 text-sm mt-0.5">{post.job_title}</p>
              {post.job_company_name && (
                <p className="text-xs text-slate-600">{post.job_company_name}</p>
              )}
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-semibold">
              View Role
            </span>
          </div>
        </Link>
      )}

      {/* Attached Project Showcase */}
      {post.project && post.project_title && (
        <div className="p-3.5 rounded-xl border border-teal-200 bg-teal-50/50 flex items-center gap-3">
          <FolderGit2 className="h-5 w-5 text-teal-600 shrink-0" />
          <div>
            <p className="text-[11px] font-bold uppercase text-teal-700">Project Showcase</p>
            <p className="text-sm font-semibold text-slate-900">{post.project_title}</p>
          </div>
        </div>
      )}

      {/* Reposted Source Preview */}
      {post.shared_from_detail && (
        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
          <p className="text-xs font-semibold text-slate-700">
            Reposted from {post.shared_from_detail.author_name}
          </p>
          <p className="text-xs text-slate-600 line-clamp-3">{post.shared_from_detail.content}</p>
        </div>
      )}

      {/* Poll Options */}
      {post.post_type === "POLL" && post.poll_options?.length > 0 && (
        <div className="space-y-2 pt-1">
          {post.poll_options.map((opt: any) => (
            <button
              key={opt.id}
              onClick={async () => {
                await nexoraApi.votePoll(post.id, opt.id);
                invalidateFeeds();
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-indigo-400 text-sm bg-slate-50 transition"
            >
              <span className="font-medium text-slate-800">{opt.text}</span>
              <span className="text-xs font-bold text-indigo-600">{opt.votes_count} votes</span>
            </button>
          ))}
        </div>
      )}

      {/* Engagement Summary & LinkedIn Action Bar */}
      <div className="pt-2.5 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{post.reactions_count} reactions</span>
          <div className="flex items-center gap-3">
            <span>{post.comments_count} comments</span>
            <span>{post.reshares_count || 0} reposts</span>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-100 text-xs">
          <div
            className="relative"
            onMouseEnter={() => setShowReactions(true)}
            onMouseLeave={() => setShowReactions(false)}
          >
            <button
              onClick={async () => {
                await nexoraApi.reactPost(post.id, post.my_reaction || "LIKE");
                invalidateFeeds();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                post.my_reaction ? "text-indigo-700 bg-indigo-50" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ThumbsUp className="h-4 w-4" />
              {post.my_reaction ? post.my_reaction.charAt(0) + post.my_reaction.slice(1).toLowerCase() : "Like"}
            </button>

            <AnimatePresence>
              {showReactions && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute bottom-full left-0 mb-1 z-20 flex items-center gap-1 bg-white border border-slate-200 shadow-lg rounded-full px-2 py-1"
                >
                  {REACTION_OPTIONS.map((rx) => {
                    const Icon = rx.icon;
                    return (
                      <button
                        key={rx.kind}
                        onClick={async () => {
                          await nexoraApi.reactPost(post.id, rx.kind);
                          setShowReactions(false);
                          invalidateFeeds();
                        }}
                        title={rx.label}
                        className={`p-1.5 rounded-full hover:bg-slate-100 ${rx.color}`}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={loadComments}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
          >
            <MessageCircle className="h-4 w-4" /> Comment
          </button>

          <button
            onClick={async () => {
              await nexoraApi.repostPost(post.id);
              invalidateFeeds();
              pushToast("Reposted to feed!");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
          >
            <Repeat2 className="h-4 w-4" /> Repost
          </button>

          <button
            onClick={async () => {
              await nexoraApi.bookmarkPost(post.id);
              invalidateFeeds();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
              post.is_bookmarked ? "text-amber-700 bg-amber-50" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Bookmark className="h-4 w-4" /> {post.is_bookmarked ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      {/* Comments Section */}
      {commentsOpen && (
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          {(commentsList ?? []).map((c: any) => (
            <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">{c.author_name}</span>
                <span className="text-[10px] text-slate-400">
                  {String(c.author_role || "").replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-slate-700 mt-1">{c.content}</p>
            </div>
          ))}
          <div className="flex gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 px-3 py-2 rounded-full border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <button
              disabled={!commentText.trim()}
              onClick={async () => {
                await nexoraApi.addComment(post.id, commentText.trim());
                setCommentText("");
                const resp = await nexoraApi.comments(post.id);
                setCommentsList(resp.data);
                invalidateFeeds();
              }}
              className="px-4 py-1.5 rounded-full bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              Reply
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export const SharedUpdatesDashboardWidget: React.FC<{ heading?: string }> = ({
  heading = "Community Updates & Share a Post (Visible to Recruiters & Candidates)",
}) => {
  const { user } = useAuth();
  const { activeFeedFilter, setActiveFeedFilter } = useAppStore();
  const [typeFilter, setTypeFilter] = useState("");
  const [includeMine, setIncludeMine] = useState(false);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const isMember = user ? MEMBER_ROLE_CODES.includes(user.role_code) : true;

  const { data: feedData, isLoading } = useQuery({
    queryKey: ["social-feed", "widget", activeFeedFilter, typeFilter, includeMine],
    queryFn: () =>
      nexoraApi
        .feed({
          ...(includeMine ? {} : { exclude_self: "true" }),
          ...(activeFeedFilter ? { hashtag: activeFeedFilter } : {}),
          ...(typeFilter ? { post_type: typeFilter } : {}),
        })
        .then((r) => r.data.results),
    enabled: !showSavedOnly,
  });

  const { data: savedPosts, isLoading: savedLoading } = useQuery({
    queryKey: ["social-feed", "bookmarks"],
    queryFn: () => nexoraApi.bookmarkedPosts().then((r) => r.data),
    enabled: showSavedOnly,
  });

  const { data: trending } = useQuery({
    queryKey: ["trending-hashtags"],
    queryFn: () => nexoraApi.trendingHashtags().then((r) => r.data),
  });

  const postsToShow = showSavedOnly ? savedPosts : feedData;
  const loadingFeed = showSavedOnly ? savedLoading : isLoading;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-indigo-600" />
            {heading}
          </h2>
          <p className="text-xs text-slate-500">
            Share updates across both Candidate and Recruiter dashboards, filter by media format or hashtag, and bookmark posts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIncludeMine((v) => !v)}
            className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition ${
              !includeMine
                ? "bg-navy-900 text-white border-navy-900 dark:bg-gold-500 dark:text-navy-950"
                : "bg-white dark:bg-charcoal border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {includeMine ? "Showing All (Inc. Mine)" : "Posts by Others Only"}
          </button>
          <button
            type="button"
            onClick={() => setShowSavedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition ${
              showSavedOnly
                ? "bg-amber-500 text-navy-950 border-amber-500"
                : "bg-white dark:bg-charcoal border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {showSavedOnly ? "Viewing Saved Posts" : "Saved Posts"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Composer + Feed Stream */}
        <div className="lg:col-span-8 space-y-4">
          <LinkedInPostComposer title="Share an Update" />

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              ["", "All Updates"],
              ["IMAGE", "Images"],
              ["VIDEO", "Videos"],
              ["DOCUMENT", "Documents"],
              ["POLL", "Polls"],
              ["JOB_SHARE", "Jobs"],
              ["PROJECT", "Projects"],
            ].map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setShowSavedOnly(false);
                  setTypeFilter(code);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  !showSavedOnly && typeFilter === code
                    ? "bg-slate-900 text-white dark:bg-indigo-600"
                    : "bg-white dark:bg-charcoal border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeFeedFilter && (
            <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
              <span>
                Filtering updates by <strong>#{activeFeedFilter}</strong>
              </span>
              <button type="button" onClick={() => setActiveFeedFilter("")} className="font-semibold text-indigo-700">
                Clear
              </button>
            </div>
          )}

          {loadingFeed ? (
            <SkeletonBlock className="h-44" />
          ) : !postsToShow?.length ? (
            <EmptyState
              title={showSavedOnly ? "No saved posts yet" : "No updates match this filter yet"}
              description={
                showSavedOnly
                  ? "Bookmark any post from the feed to keep it in your reading list."
                  : "Share an update with photos, videos, documents, polls, or job announcements above."
              }
            />
          ) : (
            <div className="space-y-4">
              {postsToShow.slice(0, 8).map((post: any) => (
                <LinkedInPostCard
                  key={post.id}
                  post={post}
                  onHashtagClick={(tag) => {
                    setShowSavedOnly(false);
                    setActiveFeedFilter(tag);
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Community Sidebar: Trending Hashtags & Quick Links */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-500" /> Trending Topics
            </h3>
            {!trending?.length ? (
              <p className="text-xs text-slate-500">Hashtags from community posts appear here.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {trending.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => {
                      setShowSavedOnly(false);
                      setActiveFeedFilter(t.name);
                    }}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition ${
                      activeFeedFilter === t.name
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    #{t.name} ({t.count})
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quick Ecosystem Hub</h3>
            <div className="grid gap-2 text-xs font-semibold">
              <Link
                to="/profile"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 text-slate-700 dark:text-slate-200 transition"
              >
                <span>My Career Passport & Posts</span>
                <span className="text-indigo-600">→</span>
              </Link>
              <Link
                to={isMember ? "/smartmatch" : "/app/smartmatch"}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 text-slate-700 dark:text-slate-200 transition"
              >
                <span>{isMember ? "SmartMatch Jobs" : "SmartMatch Talent"}</span>
                <span className="text-teal-600">→</span>
              </Link>
              <Link
                to="/network"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 text-slate-700 dark:text-slate-200 transition"
              >
                <span>Connections & Network</span>
                <span className="text-indigo-600">→</span>
              </Link>
              <Link
                to="/messages"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 text-slate-700 dark:text-slate-200 transition"
              >
                <span>Direct Messages</span>
                <span className="text-indigo-600">→</span>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
