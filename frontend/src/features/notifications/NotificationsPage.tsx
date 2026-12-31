import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Bell,
  CheckCheck,
  Mail,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
} from "lucide-react";
import { notificationsApi } from "../../api/endpoints";
import { getApiErrorMessage } from "../../api/client";
import { PageTransition } from "../../components/motion/MotionPrimitives";
import {
  Button,
  Card,
  EmptyState,
  InputField,
  SelectField,
  SkeletonBlock,
  StatusBadge,
  TabsBar,
} from "../../components/ui";
import { NotificationCard } from "../../components/ui/LuxuryCards";
import { useToast } from "../../context/ToastContext";

const EVENT_ROWS = [
  { key: "NEW_MESSAGE", label: "New Messages", desc: "Real-time chat & recruiter replies" },
  { key: "JOB_MATCH", label: "SmartMatch Job Recommendations", desc: "High-relevance roles matching your skills" },
  { key: "INTERVIEW_REMINDER", label: "Interview Schedules & Reminders", desc: "Invitations, reschedules, and reminders" },
  { key: "CONNECTION_REQUEST", label: "Networking & Connections", desc: "Connection requests, accepts & mentions" },
  { key: "APPLICATION_UPDATE", label: "Application Status Updates", desc: "Stage progression across active applications" },
  { key: "OFFER_UPDATE", label: "Employment Offers", desc: "Offer notifications & approvals" },
  { key: "CAREER_AI", label: "Career AI Completions", desc: "Resume parsing, roadmaps & mock feedback" },
  { key: "SECURITY_ALERT", label: "Critical Security Alerts", desc: "Account security alerts (always prioritized)" },
];

export const NotificationsPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState("inbox");

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list().then((r) => r.data.results ?? []),
  });

  const { data: prefs } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: () => notificationsApi.preferences().then((r) => r.data),
  });

  const { data: deliveries, refetch: refetchDeliveries } = useQuery({
    queryKey: ["notification-deliveries"],
    queryFn: () => notificationsApi.deliveries().then((r) => r.data.results ?? []),
    enabled: tab === "deliveries",
  });

  const [prefState, setPrefState] = useState<any>({
    in_app_enabled: true,
    sms_enabled: false,
    sms_consent_granted: false,
    sms_country_code: "+91",
    sms_phone_number: "",
    phone_verified: false,
    push_enabled: false,
    digest_frequency: "INSTANT",
    quiet_hours_start: "",
    quiet_hours_end: "",
    timezone_name: "UTC",
    do_not_disturb: false,
    notifications_paused: false,
    channel_matrix: {},
  });

  useEffect(() => {
    if (prefs) {
      setPrefState((prev: any) => ({
        ...prev,
        ...prefs,
        channel_matrix: prefs.channel_matrix || prev.channel_matrix,
      }));
    }
  }, [prefs]);

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notifications-badge"] });
      pushToast("All notifications marked as read.");
    },
  });

  const savePrefsMutation = useMutation({
    mutationFn: () => notificationsApi.updatePreferences(prefState),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notification-preferences"] });
      pushToast("Multi-channel notification preferences saved.");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  const verifyPhoneMutation = useMutation({
    mutationFn: () =>
      notificationsApi.verifyPhone({
        sms_country_code: prefState.sms_country_code,
        sms_phone_number: prefState.sms_phone_number,
      }),
    onSuccess: (res) => {
      setPrefState((p: any) => ({ ...p, ...res.data }));
      pushToast("Phone number verified for SMS consent.", "success");
    },
    onError: (err) => pushToast(getApiErrorMessage(err), "error"),
  });

  const testDispatchMutation = useMutation({
    mutationFn: () => notificationsApi.testDispatch("JOB_MATCH"),
    onSuccess: (res) => {
      refetchDeliveries();
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notifications-badge"] });
      pushToast(`Dispatched verification across ${(res.data || []).length} channel(s).`, "info");
    },
  });

  const toggleMatrixCell = (eventKey: string, channel: "in_app" | "email" | "sms") => {
    setPrefState((prev: any) => {
      const matrix = { ...(prev.channel_matrix || {}) };
      const row = { in_app: true, email: false, sms: false, ...(matrix[eventKey] || {}) };
      row[channel] = !row[channel];
      matrix[eventKey] = row;
      return { ...prev, channel_matrix: matrix };
    });
  };

  if (isLoading) return <SkeletonBlock className="h-64" />;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="h-6 w-6 text-indigo-600 dark:text-gold-300" />
            Notifications & Delivery Center
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Event-driven In-App, Email, and Consent-Gated SMS notifications with Quiet Hours and Delivery Audits.
          </p>
        </div>
        {tab === "inbox" && notifications && notifications.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => markAllMutation.mutate()}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        )}
      </div>

      <TabsBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: "inbox", label: `Inbox (${(notifications ?? []).filter((n) => !n.is_read).length})`, icon: Bell },
          { id: "preferences", label: "Channel Matrix & SMS", icon: SlidersHorizontal },
          { id: "deliveries", label: "Delivery Audit Log", icon: Activity },
        ]}
      />

      {/* TAB 1: INBOX */}
      {tab === "inbox" && (
        <>
          {!notifications?.length ? (
            <EmptyState title="All caught up" description="You have no notifications at the moment." />
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <NotificationCard
                  key={n.id}
                  category={n.category}
                  title={n.title}
                  message={n.message}
                  timestamp={n.created_at}
                  isRead={n.is_read}
                  onMarkRead={async () => {
                    await notificationsApi.markRead(n.id);
                    qc.invalidateQueries({ queryKey: ["notifications"] });
                    qc.invalidateQueries({ queryKey: ["notifications-badge"] });
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: CHANNEL PREFERENCES MATRIX + SMS + QUIET HOURS */}
      {tab === "preferences" && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Event Channel Matrix (In-App · Email · SMS)
                </h2>
                <p className="text-xs text-slate-500">
                  Critical security alerts remain active even when Quiet Hours or Do Not Disturb are enabled.
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => testDispatchMutation.mutate()}>
                <Send className="h-3.5 w-3.5" /> Test Delivery Pipeline
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Notification Event</th>
                    <th className="py-2.5 text-center">In-App</th>
                    <th className="py-2.5 text-center">Email</th>
                    <th className="py-2.5 text-center">SMS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {EVENT_ROWS.map((row) => {
                    const cell = prefState.channel_matrix?.[row.key] || {
                      in_app: true,
                      email: false,
                      sms: false,
                    };
                    return (
                      <tr key={row.key}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            {row.key === "SECURITY_ALERT" && <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />}
                            {row.label}
                          </p>
                          <p className="text-xs text-slate-500">{row.desc}</p>
                        </td>
                        {(["in_app", "email", "sms"] as const).map((ch) => (
                          <td key={ch} className="py-3 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(cell[ch])}
                              onChange={() => toggleMatrixCell(row.key, ch)}
                              aria-label={`${row.label} ${ch}`}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-indigo-600" /> SMS & Phone Consent Settings
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <InputField
                  label="Country Code"
                  value={prefState.sms_country_code}
                  onChange={(e) => setPrefState({ ...prefState, sms_country_code: e.target.value })}
                />
                <div className="col-span-2">
                  <InputField
                    label="Mobile Number"
                    placeholder="9876543210"
                    value={prefState.sms_phone_number}
                    onChange={(e) => setPrefState({ ...prefState, sms_phone_number: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2">
                  Status:{" "}
                  <StatusBadge status={prefState.phone_verified ? "COMPLETED" : "PENDING"} />
                </span>
                <Button size="sm" variant="secondary" onClick={() => verifyPhoneMutation.mutate()}>
                  Verify Phone Number
                </Button>
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(prefState.sms_consent_granted)}
                  onChange={(e) =>
                    setPrefState({ ...prefState, sms_consent_granted: e.target.checked })
                  }
                />
                <span>
                  I explicitly consent to receive time-sensitive SMS notifications (interview reminders & offers) when an authorized SMS provider (Twilio / MSG91) is configured.
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(prefState.sms_enabled)}
                  onChange={(e) => setPrefState({ ...prefState, sms_enabled: e.target.checked })}
                />
                Enable SMS delivery channel
              </label>
            </Card>

            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-teal-600" /> Digest, Quiet Hours & Do Not Disturb
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SelectField
                  label="Digest Cadence"
                  value={prefState.digest_frequency}
                  onChange={(e) => setPrefState({ ...prefState, digest_frequency: e.target.value })}
                >
                  <option value="INSTANT">Instant Alerts</option>
                  <option value="DAILY">Daily Digest</option>
                  <option value="WEEKLY">Weekly Digest</option>
                </SelectField>
                <InputField
                  label="Time Zone"
                  placeholder="Asia/Kolkata or UTC"
                  value={prefState.timezone_name}
                  onChange={(e) => setPrefState({ ...prefState, timezone_name: e.target.value })}
                />
                <InputField
                  label="Quiet Hours Start (HH:MM)"
                  placeholder="22:00"
                  value={prefState.quiet_hours_start}
                  onChange={(e) => setPrefState({ ...prefState, quiet_hours_start: e.target.value })}
                />
                <InputField
                  label="Quiet Hours End (HH:MM)"
                  placeholder="07:00"
                  value={prefState.quiet_hours_end}
                  onChange={(e) => setPrefState({ ...prefState, quiet_hours_end: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefState.do_not_disturb)}
                    onChange={(e) => setPrefState({ ...prefState, do_not_disturb: e.target.checked })}
                  />
                  Do Not Disturb
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefState.notifications_paused)}
                    onChange={(e) => setPrefState({ ...prefState, notifications_paused: e.target.checked })}
                  />
                  Pause Non-Critical Notifications
                </label>
              </div>
              <Button
                variant="gold"
                className="w-full"
                onClick={() => savePrefsMutation.mutate()}
                disabled={savePrefsMutation.isPending}
              >
                Save Notification Preferences
              </Button>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: DELIVERY LOGS */}
      {tab === "deliveries" && (
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Multi-Channel Delivery Audit Log
          </h2>
          {!(deliveries ?? []).length ? (
            <p className="text-xs text-slate-500">
              No outbox delivery records yet. Trigger any notification or click "Test Delivery Pipeline" in Channel Matrix.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2">Event</th>
                    <th className="py-2">Channel</th>
                    <th className="py-2">Provider</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Details / Error</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(deliveries ?? []).map((d: any) => (
                    <tr key={d.id}>
                      <td className="py-2.5 font-semibold text-slate-900 dark:text-white">{d.title}</td>
                      <td className="py-2.5">{d.channel}</td>
                      <td className="py-2.5 text-slate-500">{d.provider || "—"}</td>
                      <td className="py-2.5">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="py-2.5 text-slate-500 max-w-xs truncate">{d.error_message || "Delivered cleanly"}</td>
                      <td className="py-2.5 text-slate-400">{new Date(d.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </PageTransition>
  );
};
