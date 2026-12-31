import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Check, Eye, MessageSquare, UserPlus, Users, X } from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { AnimatedCard, PageTransition } from "../../components/motion/MotionPrimitives";
import { Card, EmptyState, SkeletonBlock } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export const NetworkPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const { data: conns, isLoading } = useQuery({
    queryKey: ["connections"],
    queryFn: () => nexoraApi.connections().then((r) => r.data.results),
  });

  const { data: suggestions } = useQuery({
    queryKey: ["connection-suggestions"],
    queryFn: () => nexoraApi.suggestions().then((r) => r.data),
  });

  const { data: views } = useQuery({
    queryKey: ["profile-views"],
    queryFn: () => nexoraApi.profileViews().then((r) => r.data),
  });

  const pendingIncoming = React.useMemo(() => {
    const map = new Map<string, any>();
    (conns || []).forEach((c) => {
      if (c.status === "PENDING" && c.receiver === user?.id && !map.has(c.requester)) {
        map.set(c.requester, c);
      }
    });
    return Array.from(map.values());
  }, [conns, user?.id]);

  const accepted = React.useMemo(() => {
    const map = new Map<string, any>();
    (conns || []).forEach((c) => {
      if (c.status === "ACCEPTED") {
        const peerId = c.requester === user?.id ? c.receiver : c.requester;
        if (!map.has(peerId)) map.set(peerId, c);
      }
    });
    return Array.from(map.values());
  }, [conns, user?.id]);

  const uniqueSuggestions = React.useMemo(() => {
    const map = new Map<string, any>();
    (suggestions || []).forEach((s) => {
      if (!map.has(s.user_id)) map.set(s.user_id, s);
    });
    return Array.from(map.values());
  }, [suggestions]);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Professional Network</h1>
          <p className="text-sm text-slate-500">
            Grow meaningful connections with engineers, mentors, and recruiters
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="px-3 py-1.5 rounded-lg bg-white border font-semibold">
            {accepted.length} Connections
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-white border font-semibold inline-flex items-center gap-1.5">
            <Eye className="h-4 w-4 text-accent-600" /> {views?.length ?? 0} Profile Views
          </span>
        </div>
      </div>

      {pendingIncoming.length > 0 && (
        <Card className="p-5 space-y-3 border-indigo-200 bg-indigo-50/30">
          <h2 className="text-base font-semibold text-slate-900">
            Pending Invitations ({pendingIncoming.length})
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {pendingIncoming.map((req) => (
              <div key={req.id} className="p-3.5 rounded-xl bg-white border flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-slate-900">{req.requester_name}</p>
                  <p className="text-xs text-slate-500">{req.requester_role.replace(/_/g, " ")}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={async () => {
                      await nexoraApi.acceptConnection(req.id);
                      qc.invalidateQueries({ queryKey: ["connections"] });
                      pushToast(`Connected with ${req.requester_name}`);
                    }}
                    className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                    aria-label="Accept"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await nexoraApi.rejectConnection(req.id);
                      qc.invalidateQueries({ queryKey: ["connections"] });
                    }}
                    className="p-2 rounded-lg border text-slate-600 hover:bg-slate-100"
                    aria-label="Decline"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-600" /> People You May Know
        </h2>
        {!uniqueSuggestions.length ? (
          <EmptyState
            title="No new suggestions right now"
            description="Check back as more professionals join NEXORA."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {uniqueSuggestions.map((s) => (
              <AnimatedCard key={s.user_id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <Link
                    to={`/u/${s.user_id}`}
                    className="font-semibold text-slate-900 hover:text-brand-600"
                  >
                    {s.full_name}
                  </Link>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {s.headline || s.role_code.replace(/_/g, " ")}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {s.mutual_connections} mutual connections · {s.location || "Global"}
                  </p>
                  {s.shared_skills?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {s.shared_skills.map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded bg-slate-100 text-[11px]">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={async () => {
                    await nexoraApi.sendConnection(s.user_id);
                    qc.invalidateQueries({ queryKey: ["connection-suggestions"] });
                    qc.invalidateQueries({ queryKey: ["connections"] });
                    pushToast(`Connection request sent to ${s.full_name}`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Connect
                </button>
              </AnimatedCard>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Your Connections</h2>
        {isLoading ? (
          <SkeletonBlock className="h-32" />
        ) : !accepted.length ? (
          <p className="text-sm text-slate-500">You have not accepted connections yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {accepted.map((c) => {
              const peerId = c.requester === user?.id ? c.receiver : c.requester;
              const peerName = c.requester === user?.id ? c.receiver_name : c.requester_name;
              const peerRole = c.requester === user?.id ? c.receiver_role : c.requester_role;
              return (
                <Card key={c.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <Link to={`/u/${peerId}`} className="font-semibold text-sm text-slate-900 hover:text-brand-600">
                      {peerName}
                    </Link>
                    <p className="text-xs text-slate-500">{peerRole.replace(/_/g, " ")}</p>
                  </div>
                  <Link
                    to={`/messages?to=${peerId}`}
                    className="p-2 rounded-lg border text-slate-700 hover:bg-slate-50"
                    aria-label="Message"
                  >
                    <MessageSquare className="h-4 w-4" />
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageTransition>
  );
};
