import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { getApiErrorMessage } from "../../api/client";
import { Card } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

interface CareerAssistantTabProps {
  convs: any[] | undefined;
  refetchConvs: () => Promise<unknown>;
}

const STARTER_PROMPTS = [
  "Tell me about the role of a Data Engineer",
  "Where should I start DSA concepts for high career growth?",
  "What are the core concepts in NLP and Transformers?",
  "How should I design scalable backend APIs with Django?",
  "Tips to improve my resume for ATS screening",
  "Explain SQL JOIN types and ACID transactions",
];

export const CareerAssistantTab: React.FC<CareerAssistantTabProps> = ({ convs, refetchConvs }) => {
  const { pushToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [isAsking, setIsAsking] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [historyFilter, setHistoryFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const sessions = convs ?? [];
  const activeConv =
    activeConvId === "__new__"
      ? undefined
      : sessions.find((c: any) => c.id === activeConvId) || sessions[0];

  const filteredSessions = sessions.filter((c: any) =>
    !historyFilter.trim()
      ? true
      : (c.title || "").toLowerCase().includes(historyFilter.trim().toLowerCase())
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages?.length, activeConv?.id, isAsking]);

  const handleNewSession = async () => {
    if (isCreatingSession || isAsking) return;
    setIsCreatingSession(true);
    try {
      const res = await nexoraApi.createAiSession("New Career Session");
      await refetchConvs();
      setActiveConvId(res.data.id);
      setPrompt("");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Could not start new session."), "error");
    } finally {
      setIsCreatingSession(false);
    }
  };

  const handleRenameSession = async (convId: string) => {
    const clean = editTitle.trim();
    if (!clean) {
      setEditingId(null);
      return;
    }
    try {
      await nexoraApi.renameAiSession(convId, clean);
      setEditingId(null);
      await refetchConvs();
      pushToast("Chat renamed.");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Could not rename chat."), "error");
    }
  };

  const handleDeleteSession = async (convId: string) => {
    try {
      await nexoraApi.deleteAiSession(convId);
      const remaining = sessions.filter((c: any) => c.id !== convId);
      if (activeConv?.id === convId) {
        setActiveConvId(remaining[0]?.id ?? "__new__");
      }
      await refetchConvs();
      pushToast("Chat session deleted.");
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Could not delete chat."), "error");
    }
  };

  const sendCoachPrompt = async (textToSend?: string) => {
    const clean = (textToSend ?? prompt).trim();
    if (!clean || isAsking) return;
    setIsAsking(true);
    try {
      const targetConvId = activeConv?.id;
      const res = await nexoraApi.askAiAssistant(clean, targetConvId);
      setActiveConvId(res.data.id);
      if (!textToSend) setPrompt("");
      await refetchConvs();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Could not reach Career AI."), "error");
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <Card className="p-4 sm:p-5 overflow-hidden">
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Main Active Chat Pane */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 truncate">
                <MessageSquare className="h-4 w-4 text-accent-600 shrink-0" />
                <span className="truncate">
                  {activeConv ? activeConv.title : "New Career Coaching Session"}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {activeConv
                  ? `${activeConv.messages?.length ?? 0} messages in this conversation`
                  : "Ask any career, engineering, DSA, data, or interview question"}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleNewSession}
                disabled={isCreatingSession || isAsking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> New Session
              </button>
              <button
                type="button"
                onClick={() => setIsRightPanelOpen((v) => !v)}
                aria-label={isRightPanelOpen ? "Close chat history sidebar" : "Open chat history sidebar"}
                title={isRightPanelOpen ? "Close chat history" : "Open chat history"}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isRightPanelOpen ? (
                  <>
                    <PanelRightClose className="h-4 w-4 text-slate-600" />
                    <span className="hidden sm:inline">Hide Chats</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="h-4 w-4 text-slate-600" />
                    <span className="hidden sm:inline">Chats ({sessions.length})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Starter Prompt Chips */}
          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isAsking}
                onClick={() => sendCoachPrompt(chip)}
                className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium transition disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Active Conversation Messages Only */}
          <div className="h-[430px] overflow-y-auto space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            {!activeConv?.messages?.length ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 px-4">
                <Sparkles className="h-8 w-8 text-indigo-500 mb-2" />
                <p className="text-sm font-semibold text-slate-800">Start a focused conversation</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  Only this session&apos;s messages appear here. Switch, rename, or delete saved chats from the right panel.
                </p>
              </div>
            ) : (
              activeConv.messages.map((m: any) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === "USER" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed shadow-sm ${
                      m.sender === "USER"
                        ? "bg-indigo-600 text-white max-w-[80%]"
                        : "bg-white border border-slate-200 text-slate-800 max-w-[90%]"
                    }`}
                  >
                    {m.sender !== "USER" && (
                      <div className="flex items-center justify-between gap-3 text-[11px] font-bold text-teal-700 mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" /> NEXORA Career Coach
                        </span>
                        {m.provider && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 font-medium text-[10px]">
                            {m.provider}
                          </span>
                        )}
                      </div>
                    )}
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {isAsking && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 text-xs bg-white border border-slate-200 text-slate-500 animate-pulse">
                  NEXORA Career Coach is crafting your response...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCoachPrompt();
            }}
            className="flex gap-2"
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Career AI (e.g. Data Engineer roadmap, System Design, or SQL JOINs)..."
              className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isAsking}
              className="px-5 py-2.5 rounded-xl bg-accent-600 text-white text-sm font-semibold hover:bg-accent-700 disabled:opacity-50"
            >
              {isAsking ? "Thinking..." : "Ask AI"}
            </button>
          </form>
        </div>

        {/* Right-Side Collapsible ChatGPT-Style History Panel */}
        {isRightPanelOpen && (
          <aside
            aria-label="Chat history panel"
            className="w-full lg:w-72 shrink-0 rounded-xl border border-slate-200 bg-slate-50/90 flex flex-col max-h-[580px]"
          >
            <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Chat History ({sessions.length})
              </span>
              <button
                type="button"
                onClick={handleNewSession}
                disabled={isCreatingSession || isAsking}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            </div>

            {sessions.length > 2 && (
              <div className="p-2.5 border-b border-slate-200">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    value={historyFilter}
                    onChange={(e) => setHistoryFilter(e.target.value)}
                    placeholder="Filter chats..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredSessions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8 px-3">
                  No saved chat sessions yet. Start a conversation or click + New.
                </p>
              ) : (
                filteredSessions.map((c: any) => {
                  const isActive = activeConv?.id === c.id;
                  const isEditing = editingId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`group rounded-lg border p-2 transition ${
                        isActive
                          ? "bg-indigo-50 border-indigo-200 shadow-xs"
                          : "bg-white border-slate-200/80 hover:border-slate-300"
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRenameSession(c.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            aria-label="Rename chat title"
                            className="flex-1 min-w-0 px-2 py-1 text-xs border border-indigo-300 rounded bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSession(c.id)}
                            aria-label="Save chat title"
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel rename"
                            className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveConvId(c.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <p
                              className={`text-xs font-semibold truncate ${
                                isActive ? "text-indigo-900" : "text-slate-800"
                              }`}
                            >
                              {c.title || "Career Coaching Session"}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {c.messages?.length ?? 0} msgs ·{" "}
                              {c.updated_at ? new Date(c.updated_at).toLocaleDateString() : ""}
                            </p>
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(c.id);
                                setEditTitle(c.title || "");
                              }}
                              aria-label={`Rename ${c.title || "chat"}`}
                              title="Rename chat"
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSession(c.id)}
                              aria-label={`Delete ${c.title || "chat"}`}
                              title="Delete chat"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>
    </Card>
  );
};
