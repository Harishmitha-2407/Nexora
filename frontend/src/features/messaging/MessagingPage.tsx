import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCheck,
  Download,
  ExternalLink,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import { ACCESS_TOKEN_KEY, getApiErrorMessage } from "../../api/client";
import { nexoraApi } from "../../api/nexora";
import { PageTransition } from "../../components/motion/MotionPrimitives";
import { Card, EmptyState, SkeletonBlock } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export const MessagingPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();

  const [activeConvId, setActiveConvId] = useState<string>("");
  const [convSearch, setConvSearch] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [typingPeer, setTypingPeer] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const typingStopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledToParam = useRef<string>("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    data: conversations,
    isLoading: convsLoading,
    refetch: refetchConvs,
  } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => nexoraApi.conversations().then((r) => r.data.results),
    refetchInterval: 15000,
  });

  const { data: contacts, isLoading: contactsLoading } = useQuery({
    queryKey: ["messaging-contacts", contactSearch],
    queryFn: () => nexoraApi.messagingContacts(contactSearch).then((r) => r.data),
    enabled: showNewChat,
  });

  // Start or open conversation when ?to=<userId> is in query string
  useEffect(() => {
    const toId = params.get("to");
    if (!toId || handledToParam.current === toId) return;
    handledToParam.current = toId;
    nexoraApi
      .startConversation(toId)
      .then((res) => {
        setActiveConvId(res.data.id);
        setMobileShowThread(true);
        refetchConvs();
        params.delete("to");
        setParams(params, { replace: true });
      })
      .catch((err) => {
        pushToast(getApiErrorMessage(err, "Unable to open conversation."), "error");
      });
  }, [params, setParams, refetchConvs, pushToast]);

  const currentId = activeConvId || conversations?.[0]?.id || "";

  const activeConversation = useMemo(
    () => (conversations || []).find((c: any) => c.id === currentId),
    [conversations, currentId]
  );

  const activePeer = useMemo(() => {
    if (!activeConversation) return null;
    return (
      activeConversation.participants?.find((p: any) => p.id !== user?.id) ||
      activeConversation.participants?.[0] ||
      null
    );
  }, [activeConversation, user?.id]);

  const filteredConversations = useMemo(() => {
    const list = conversations || [];
    if (!convSearch.trim()) return list;
    const q = convSearch.trim().toLowerCase();
    return list.filter((c: any) => {
      const peer = c.participants?.find((p: any) => p.id !== user?.id) || c.participants?.[0];
      const name = String(peer?.full_name || "").toLowerCase();
      const preview = String(c.last_message?.body || "").toLowerCase();
      return name.includes(q) || preview.includes(q);
    });
  }, [conversations, convSearch, user?.id]);

  const {
    data: messages,
    isLoading: msgsLoading,
    refetch: refetchMsgs,
  } = useQuery({
    queryKey: ["conv-messages", currentId],
    queryFn: () => nexoraApi.messages(currentId).then((r) => r.data),
    enabled: !!currentId,
    refetchInterval: 5000,
  });

  // Reset typing banner and mark conversation read whenever active thread changes or messages arrive
  useEffect(() => {
    setTypingPeer("");
    if (!currentId) return;
    nexoraApi
      .markConversationRead(currentId)
      .then(() => {
        qc.invalidateQueries({ queryKey: ["conversations"] });
        qc.invalidateQueries({ queryKey: ["notifications-badge"] });
      })
      .catch(() => {});
  }, [currentId, messages?.length, qc]);

  // Auto-scroll to latest message cleanly
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length, currentId]);

  // Real-time WebSocket listener (chat updates, typing state, read receipts)
  useEffect(() => {
    if (!currentId) return;
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) return;
    const apiBase = import.meta.env.VITE_API_BASE_URL || `${window.location.origin}/api/v1`;
    const wsOrigin = apiBase.startsWith("http")
      ? apiBase.replace(/^http/, "ws").replace(/\/api\/v1\/?$/, "")
      : window.location.origin.replace(/^http/, "ws");
    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(`${wsOrigin}/ws/chat/${currentId}/?token=${token}`);
      socket.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === "message") {
            refetchMsgs();
            qc.invalidateQueries({ queryKey: ["conversations"] });
            qc.invalidateQueries({ queryKey: ["notifications-badge"] });
          } else if (data.type === "typing") {
            if (typingClearTimer.current) clearTimeout(typingClearTimer.current);
            if (data.is_typing) {
              setTypingPeer(`${data.user_name} is typing...`);
              typingClearTimer.current = setTimeout(() => setTypingPeer(""), 3200);
            } else {
              setTypingPeer("");
            }
          } else if (data.type === "read") {
            refetchMsgs();
          }
        } catch {
          // Ignore malformed frame
        }
      };
      wsRef.current = socket;
    } catch {
      wsRef.current = null;
    }
    return () => {
      if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
      if (typingClearTimer.current) clearTimeout(typingClearTimer.current);
      socket?.close();
      wsRef.current = null;
    };
  }, [currentId, refetchMsgs, qc]);

  const emitTyping = (isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: "typing", is_typing: isTyping }));
      } catch {
        // Ignore if socket closed mid-keystroke
      }
    }
  };

  const handleInputChange = (val: string) => {
    setBody(val);
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    if (!val.trim()) {
      emitTyping(false);
      return;
    }
    emitTyping(true);
    typingStopTimer.current = setTimeout(() => emitTyping(false), 1800);
  };

  const handleStartNewChat = async (recipientId: string) => {
    try {
      const res = await nexoraApi.startConversation(recipientId);
      setActiveConvId(res.data.id);
      setShowNewChat(false);
      setContactSearch("");
      setMobileShowThread(true);
      await refetchConvs();
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to start conversation."), "error");
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!body.trim() && !attachment) || !currentId || sending) return;
    const text = body.trim();
    const fileToSend = attachment;
    setSending(true);
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    emitTyping(false);
    try {
      const res = await nexoraApi.sendMessage(currentId, text, fileToSend);
      qc.setQueryData<any[]>(["conv-messages", currentId], (prev = []) => {
        const list = Array.isArray(prev) ? prev : [];
        return list.some((m) => m.id === res.data.id) ? list : [...list, res.data];
      });
      setBody("");
      setAttachment(null);
      await Promise.all([refetchMsgs(), refetchConvs()]);
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Message could not be sent."), "error");
    } finally {
      setSending(false);
    }
  };

  const handleDownloadAttachment = async (msgId: string, filename: string) => {
    if (!currentId) return;
    try {
      const resp = await nexoraApi.downloadChatAttachment(currentId, msgId);
      const url = URL.createObjectURL(resp.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "attachment";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast(getApiErrorMessage(err, "Unable to download attachment."), "error");
    }
  };

  return (
    <PageTransition className="grid grid-cols-1 md:grid-cols-12 gap-4 min-h-[72vh] md:h-[calc(100vh-10rem)]">
      {/* Left Rail: Conversations & New Chat Picker */}
      <Card
        className={`md:col-span-4 p-4 flex flex-col overflow-hidden ${
          mobileShowThread ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h1 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-600" /> Messages
          </h1>
          <button
            type="button"
            onClick={() => setShowNewChat((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950 text-xs font-semibold hover:opacity-90 transition"
          >
            {showNewChat ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showNewChat ? "Close" : "New Chat"}
          </button>
        </div>

        {showNewChat ? (
          <div className="flex-1 flex flex-col overflow-hidden space-y-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search members, candidates, or recruiters..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-900 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5">
              {contactsLoading ? (
                <SkeletonBlock className="h-24" />
              ) : !contacts?.length ? (
                <p className="text-xs text-slate-500 py-4 text-center">No matching active members found.</p>
              ) : (
                contacts.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => handleStartNewChat(person.id)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-navy-800 transition flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{person.full_name}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {String(person.role_code || "").replace(/_/g, " ")}
                      </p>
                    </div>
                    {person.is_connected && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        Connected
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
                placeholder="Filter conversations..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-navy-900 text-xs"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {convsLoading ? (
                <SkeletonBlock className="h-32" />
              ) : !filteredConversations.length ? (
                <div className="text-center py-8 px-3 space-y-2">
                  <p className="text-xs text-slate-500">
                    {conversations?.length
                      ? "No conversations match your search."
                      : "No conversations yet. Click New Chat above to message any connection or team member."}
                  </p>
                </div>
              ) : (
                filteredConversations.map((c: any) => {
                  const peer = c.participants?.find((p: any) => p.id !== user?.id) || c.participants?.[0];
                  const isSelected = currentId === c.id;
                  const unread = Number(c.unread_count || 0);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveConvId(c.id);
                        setMobileShowThread(true);
                      }}
                      className={`w-full text-left p-3 rounded-xl border text-sm transition-colors flex items-start justify-between gap-2 ${
                        isSelected
                          ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-gold-400/60"
                          : "bg-white dark:bg-charcoal border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-navy-900"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-full bg-navy-900 text-gold-300 text-xs font-bold flex items-center justify-center shrink-0">
                          {String(peer?.full_name || "CX").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {peer?.full_name || "Conversation"}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {c.last_message?.body ||
                              (c.last_message?.attachment_name
                                ? `📎 ${c.last_message.attachment_name}`
                                : "No messages yet")}
                          </p>
                        </div>
                      </div>
                      {unread > 0 && !isSelected && (
                        <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {unread}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </Card>

      {/* Right Pane: Active Chat Thread */}
      <Card
        className={`md:col-span-8 p-4 flex flex-col overflow-hidden ${
          !mobileShowThread && !currentId ? "hidden md:flex" : mobileShowThread ? "flex" : "hidden md:flex"
        }`}
      >
        {!currentId ? (
          <div className="m-auto">
            <EmptyState
              title="Select or start a conversation"
              description="Click New Chat to message candidates, recruiters, or network connections in real time."
            />
          </div>
        ) : (
          <>
            {/* Peer Header */}
            <div className="pb-3 mb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-navy-900 to-indigo-700 text-gold-300 text-xs font-bold flex items-center justify-center shrink-0">
                  {String(activePeer?.full_name || "CX").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {activePeer?.full_name || "Conversation"}
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    {String(activePeer?.role_code || "Member").replace(/_/g, " ")}
                  </p>
                </div>
              </div>
              {activePeer?.id && (
                <Link
                  to={`/u/${activePeer.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  Profile <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {msgsLoading ? (
                <SkeletonBlock className="h-40" />
              ) : !(messages || []).length ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No messages yet — say hello to start the conversation!
                </div>
              ) : (
                (messages || []).map((m: any) => {
                  const mine = String(m.sender) === String(user?.id);
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          mine
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 dark:bg-navy-800 text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                        {m.has_attachment && m.attachment_name && (
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(m.id, m.attachment_name)}
                            className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                              mine
                                ? "bg-white/15 border-white/25 text-white hover:bg-white/25"
                                : "bg-white dark:bg-charcoal border-slate-200 dark:border-slate-700 text-indigo-700 dark:text-gold-300 hover:bg-slate-50"
                            }`}
                          >
                            <Download className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate max-w-[180px]">{m.attachment_name}</span>
                          </button>
                        )}
                        <p
                          className={`text-[10px] mt-1 flex items-center gap-1 ${
                            mine ? "text-indigo-200 justify-end" : "text-slate-400"
                          }`}
                        >
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {mine && m.read_by_count > 0 && <CheckCheck className="h-3 w-3" />}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {typingPeer && <p className="text-xs text-indigo-500 italic py-1">{typingPeer}</p>}

            {/* Pending attachment pill */}
            {attachment && (
              <div className="mt-2 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 text-xs flex items-center justify-between gap-2">
                <span className="truncate text-indigo-800 dark:text-indigo-200 font-medium">
                  📎 {attachment.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-slate-500 hover:text-rose-600"
                  aria-label="Remove attachment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setAttachment(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-navy-800"
                title="Attach document or image"
                aria-label="Attach file"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                value={body}
                onChange={(e) => handleInputChange(e.target.value)}
                onBlur={() => emitTyping(false)}
                placeholder="Write a message..."
                className="flex-1 px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-navy-900 rounded-xl text-sm"
              />
              <button
                type="submit"
                disabled={sending || (!body.trim() && !attachment)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </>
        )}
      </Card>
    </PageTransition>
  );
};
