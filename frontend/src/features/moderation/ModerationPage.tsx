import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import { PageTransition } from "../../components/motion/MotionPrimitives";
import { Card, EmptyState, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

export const ModerationPage: React.FC = () => {
  const { pushToast } = useToast();
  const { data: reports, isLoading, refetch } = useQuery({
    queryKey: ["moderation-reports"],
    queryFn: () => nexoraApi.reports().then((r) => r.data.results),
  });

  const act = async (id: string, action_type: string) => {
    await nexoraApi.moderateReport(id, { action_type, notes: `Actioned via Admin Console` });
    refetch();
    pushToast(`Moderation action ${action_type} recorded.`);
  };

  return (
    <PageTransition className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
        <Flag className="h-6 w-6 text-rose-600" /> Platform Moderation & Safety Queue
      </h1>

      {isLoading ? (
        <SkeletonBlock className="h-48" />
      ) : !reports?.length ? (
        <EmptyState title="No active reports" description="Flagged posts, reviews, jobs, or users appear here." />
      ) : (
        <div className="space-y-3">
          {reports.map((rep: any) => (
            <Card key={rep.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-slate-100">
                    {rep.target_type}
                  </span>
                  <StatusBadge status={rep.status} />
                </div>
                <p className="font-semibold text-slate-900 mt-1">{rep.reason}</p>
                <p className="text-xs text-slate-500">
                  Reported by {rep.reporter_name} · Target ID: {rep.target_id}
                </p>
              </div>
              {rep.status === "OPEN" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => act(rep.id, "REMOVE_CONTENT")}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                  >
                    Remove Content
                  </button>
                  <button
                    onClick={() => act(rep.id, "DISMISS")}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </PageTransition>
  );
};
