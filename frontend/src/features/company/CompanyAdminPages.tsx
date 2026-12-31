import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { auditApi, companiesApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { Card, PaginationBar, SkeletonBlock, StatusBadge } from "../../components/ui";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { useToast } from "../../context/ToastContext";

export const CompanyProfileTeamPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const { data: company } = useQuery({
    queryKey: ["current-company"],
    queryFn: () => companiesApi.current().then((r) => r.data),
  });
  const { data: depts, refetch: refetchDepts } = useQuery({
    queryKey: ["departments"],
    queryFn: () => companiesApi.departments().then((r) => r.data.results),
  });
  const { data: members, refetch: refetchMembers } = useQuery({
    queryKey: ["company-members"],
    queryFn: () => companiesApi.members().then((r) => r.data.results),
  });

  const [compForm, setCompForm] = useState({ name: "", industry: "", location: "", website: "", description: "" });
  const [newDept, setNewDept] = useState("");
  const [invite, setInvite] = useState({
    full_name: "",
    email: "",
    password: "",
    role_code: "RECRUITER",
    job_title: "",
  });

  useEffect(() => {
    if (company) {
      setCompForm({
        name: company.name,
        industry: company.industry,
        location: company.location,
        website: company.website,
        description: company.description,
      });
    }
  }, [company]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Company Profile, Departments & Team</h1>

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Company Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            value={compForm.name}
            onChange={(e) => setCompForm({ ...compForm, name: e.target.value })}
            placeholder="Company Name"
            className="px-3 py-2 border rounded-lg text-sm"
          />
          <input
            value={compForm.industry}
            onChange={(e) => setCompForm({ ...compForm, industry: e.target.value })}
            placeholder="Industry"
            className="px-3 py-2 border rounded-lg text-sm"
          />
          <input
            value={compForm.location}
            onChange={(e) => setCompForm({ ...compForm, location: e.target.value })}
            placeholder="Location"
            className="px-3 py-2 border rounded-lg text-sm"
          />
          <input
            value={compForm.website}
            onChange={(e) => setCompForm({ ...compForm, website: e.target.value })}
            placeholder="Website URL"
            className="px-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <textarea
          rows={3}
          value={compForm.description}
          onChange={(e) => setCompForm({ ...compForm, description: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg text-sm"
        />
        <button
          onClick={async () => {
            try {
              await companiesApi.updateCurrent(compForm);
              qc.invalidateQueries({ queryKey: ["current-company"] });
              pushToast("Company profile updated.");
            } catch (err) {
              pushToast(getApiErrorMessage(err), "error");
            }
          }}
          className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
        >
          Save Company Profile
        </button>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Departments</h2>
          <div className="flex gap-2">
            <input
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              placeholder="New department name"
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <button
              onClick={async () => {
                if (!newDept.trim()) return;
                await companiesApi.createDepartment({ name: newDept.trim() });
                setNewDept("");
                refetchDepts();
                pushToast("Department created.");
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              Add
            </button>
          </div>
          <div className="space-y-2">
            {depts?.map((d) => (
              <div key={d.id} className="p-2.5 rounded-lg bg-slate-50 border text-sm flex justify-between">
                <span>{d.name}</span>
                <span className="text-xs text-slate-500">{d.member_count} members</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Invite Employee / Team Member</h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Full Name"
              value={invite.full_name}
              onChange={(e) => setInvite({ ...invite, full_name: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <input
              placeholder="Work Email"
              value={invite.email}
              onChange={(e) => setInvite({ ...invite, email: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <PasswordInput
              placeholder="Temporary Password"
              value={invite.password}
              onChange={(e) => setInvite({ ...invite, password: e.target.value })}
              className="border-slate-200"
            />
            <select
              value={invite.role_code}
              onChange={(e) => setInvite({ ...invite, role_code: e.target.value })}
              className="px-3 py-2 border rounded-lg text-sm"
            >
              <option value="RECRUITER">Recruiter</option>
              <option value="HIRING_MANAGER">Hiring Manager</option>
              <option value="INTERVIEWER">Interviewer</option>
              <option value="COMPANY_ADMIN">Company Admin</option>
            </select>
          </div>
          <button
            onClick={async () => {
              try {
                await companiesApi.inviteMember(invite);
                setInvite({ full_name: "", email: "", password: "", role_code: "RECRUITER", job_title: "" });
                refetchMembers();
                pushToast("Team member added.");
              } catch (err) {
                pushToast(getApiErrorMessage(err), "error");
              }
            }}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            Add Team Member
          </button>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Team Directory</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {members?.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="py-2.5 font-medium">{m.full_name}</td>
                  <td className="py-2.5 text-slate-600">{m.email}</td>
                  <td className="py-2.5 text-xs">{m.role_code}</td>
                  <td className="py-2.5">
                    <StatusBadge status={m.is_active ? "ACTIVE" : "CLOSED"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [moduleFilter, setModuleFilter] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", page, moduleFilter],
    queryFn: () =>
      auditApi
        .list({ page: String(page), ...(moduleFilter ? { module: moduleFilter } : {}) })
        .then((r) => r.data),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Security & Audit Logs</h1>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm bg-white"
        >
          <option value="">All Modules</option>
          <option value="accounts">Accounts</option>
          <option value="companies">Companies</option>
          <option value="jobs">Jobs</option>
          <option value="applications">Applications</option>
          <option value="interviews">Interviews</option>
          <option value="offers">Offers</option>
          <option value="ai_matching">AI Matching</option>
        </select>
      </div>
      {isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 uppercase text-slate-500 border-b">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Module</th>
                <th className="p-3">Action</th>
                <th className="p-3">Correlation ID</th>
              </tr>
            </thead>
            <tbody>
              {data?.results.map((log) => (
                <tr key={log.id} className="border-b last:border-0">
                  <td className="p-3">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="p-3 font-medium">{log.user_email || "System"}</td>
                  <td className="p-3">{log.module}</td>
                  <td className="p-3 font-semibold text-slate-800">{log.action}</td>
                  <td className="p-3 font-mono text-slate-500">{log.correlation_id || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && (
            <div className="p-4">
              <PaginationBar page={page} count={data.count} onPageChange={setPage} />
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { pushToast } = useToast();
  const { data: settings, refetch } = useQuery({
    queryKey: ["company-settings"],
    queryFn: () => companiesApi.settings().then((r) => r.data),
  });

  const [form, setForm] = useState({
    allow_reapplication: false,
    require_offer_approval: true,
    enable_ocr_parsing: true,
    data_retention_days: 365,
    ai_weight_required_skills: "0.35",
    ai_weight_preferred_skills: "0.15",
    ai_weight_semantic: "0.25",
    ai_weight_experience: "0.15",
    ai_weight_education: "0.10",
  });

  useEffect(() => {
    if (settings) {
      setForm({
        allow_reapplication: settings.allow_reapplication,
        require_offer_approval: settings.require_offer_approval,
        enable_ocr_parsing: settings.enable_ocr_parsing,
        data_retention_days: settings.data_retention_days,
        ai_weight_required_skills: settings.ai_weight_required_skills,
        ai_weight_preferred_skills: settings.ai_weight_preferred_skills,
        ai_weight_semantic: settings.ai_weight_semantic,
        ai_weight_experience: settings.ai_weight_experience,
        ai_weight_education: settings.ai_weight_education,
      });
    }
  }, [settings]);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Recruitment & AI Configuration</h1>
      <Card className="p-6 space-y-4">
        <label className="flex items-center justify-between text-sm">
          <span>Allow Candidate Reapplication after Rejection</span>
          <input
            type="checkbox"
            checked={form.allow_reapplication}
            onChange={(e) => setForm({ ...form, allow_reapplication: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span>Require Offer Approval before Sending</span>
          <input
            type="checkbox"
            checked={form.require_offer_approval}
            onChange={(e) => setForm({ ...form, require_offer_approval: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span>Enable OCR for Scanned PDF Resumes</span>
          <input
            type="checkbox"
            checked={form.enable_ocr_parsing}
            onChange={(e) => setForm({ ...form, enable_ocr_parsing: e.target.checked })}
          />
        </label>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Data Retention Policy (Days)</label>
          <input
            type="number"
            value={form.data_retention_days}
            onChange={(e) => setForm({ ...form, data_retention_days: Number(e.target.value) })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div className="pt-3 border-t">
          <p className="text-sm font-semibold text-slate-900 mb-2">
            AI Matching Formula Weights (must sum to 1.00)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              ["ai_weight_required_skills", "Required"],
              ["ai_weight_preferred_skills", "Preferred"],
              ["ai_weight_semantic", "Semantic"],
              ["ai_weight_experience", "Experience"],
              ["ai_weight_education", "Education"],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-slate-500">{label}</label>
                <input
                  value={String(form[key as keyof typeof form])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-2 py-1.5 border rounded-lg text-sm"
                />
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={async () => {
            try {
              await companiesApi.updateSettings(form);
              refetch();
              pushToast("Settings saved.");
            } catch (err) {
              pushToast(getApiErrorMessage(err), "error");
            }
          }}
          className="px-5 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-semibold"
        >
          Save Settings
        </button>
      </Card>
    </div>
  );
};
