import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Download, Plus } from "lucide-react";
import { applicationsApi, offersApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, EmptyState, SkeletonBlock, StatusBadge } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

export const OffersManagementPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(Boolean(searchParams.get("application")));
  const [form, setForm] = useState({
    application: searchParams.get("application") || "",
    salary_amount: "100000",
    currency: "USD",
    employment_type: "FULL_TIME",
    joining_date: "",
    expiry_date: "",
    terms_and_conditions: "Standard employment terms and confidentiality agreement.",
  });

  const { data: offers, isLoading } = useQuery({
    queryKey: ["offers-list"],
    queryFn: () => offersApi.list().then((r) => r.data.results),
  });

  const { data: apps } = useQuery({
    queryKey: ["apps-for-offer"],
    queryFn: () => applicationsApi.list({ page_size: "100" }).then((r) => r.data.results),
  });

  const createMutation = useMutation({
    mutationFn: () => offersApi.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["offers-list"] });
      setShowCreate(false);
      pushToast("Draft offer created.");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  const runAction = async (id: string, act: "submit-approval" | "approve" | "send" | "withdraw") => {
    try {
      await offersApi.action(id, act);
      qc.invalidateQueries({ queryKey: ["offers-list"] });
      pushToast(`Offer ${act.replace("-", " ")} succeeded.`);
    } catch (err) {
      pushToast(getApiErrorMessage(err), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Offer Management</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
        >
          <Plus className="h-4 w-4" /> Create Offer
        </button>
      </div>

      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : !offers?.length ? (
        <EmptyState title="No offers created" description="Create an employment offer for a selected candidate." />
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => (
            <Card key={offer.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900">
                    {offer.candidate_name} — {offer.job_title}
                  </p>
                  <StatusBadge status={offer.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {offer.currency} {Number(offer.salary_amount).toLocaleString()} · Joining: {offer.joining_date} ·
                  Expires: {offer.expiry_date}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {offer.status === "DRAFT" && (
                  <button
                    onClick={() => runAction(offer.id, "submit-approval")}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                  >
                    Submit for Approval
                  </button>
                )}
                {offer.status === "PENDING_APPROVAL" && (
                  <button
                    onClick={() => runAction(offer.id, "approve")}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold"
                  >
                    Approve Offer
                  </button>
                )}
                {offer.status === "APPROVED" && (
                  <button
                    onClick={() => runAction(offer.id, "send")}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                  >
                    Send to Candidate
                  </button>
                )}
                {offer.has_document && (
                  <button
                    onClick={async () => {
                      const resp = await offersApi.downloadPdf(offer.id);
                      const url = URL.createObjectURL(new Blob([resp.data]));
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `offer-${offer.id}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Offer PDF
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Create Employment Offer</h3>
            <select
              value={form.application}
              onChange={(e) => setForm({ ...form, application: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">Select Application...</option>
              {apps?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.candidate_name} — {a.job_title} ({a.status})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={form.salary_amount}
                onChange={(e) => setForm({ ...form, salary_amount: e.target.value })}
                placeholder="Salary"
                className="px-3 py-2 border rounded-lg text-sm"
              />
              <input
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                placeholder="Currency"
                className="px-3 py-2 border rounded-lg text-sm"
              />
              <div>
                <label className="text-xs text-slate-600">Joining Date</label>
                <input
                  type="date"
                  value={form.joining_date}
                  onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-600">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiry_date}
                  onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
              </div>
            </div>
            <textarea
              rows={3}
              value={form.terms_and_conditions}
              onChange={(e) => setForm({ ...form, terms_and_conditions: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg border text-sm">
                Cancel
              </button>
              <button
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending || !form.application}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
              >
                Create Offer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
