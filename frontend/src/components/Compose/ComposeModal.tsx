"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { api, SchedulePayload } from "@/lib/api";
import { CSVUpload } from "./CSVUpload";
import toast from "react-hot-toast";

interface Lead {
  email: string;
  name?: string;
}

interface ComposeModalProps {
  onClose: () => void;
  onScheduled: () => void;
}

export function ComposeModal({ onClose, onScheduled }: ComposeModalProps) {
  const { data: session } = useSession();

  const [form, setForm] = useState({
    sender: session?.user?.email ?? "",
    subject: "",
    body: "",
    scheduledAt: "",
    hourlyLimit: 20,
    minDelaySec: 10,
  });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.sender || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.sender)) e.sender = "Valid sender email required";
    if (!form.subject.trim()) e.subject = "Subject is required";
    if (!form.body.trim()) e.body = "Email body is required";
    if (!form.scheduledAt) e.scheduledAt = "Scheduled time is required";
    if (leads.length === 0) e.leads = "Upload a CSV with at least one recipient";
    if (form.hourlyLimit < 1) e.hourlyLimit = "Min hourly limit is 1";
    if (form.minDelaySec < 0) e.minDelaySec = "Min delay must be ≥ 0";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const payload: SchedulePayload = {
        sender: form.sender,
        subject: form.subject,
        body: form.body,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        hourlyLimit: form.hourlyLimit,
        minDelaySec: form.minDelaySec,
        leads,
      };

      const result = await api.scheduleEmail(payload);
      toast.success(`✅ Scheduled ${result.totalLeads} email${result.totalLeads !== 1 ? "s" : ""}!`);
      onScheduled();
    } catch (err) {
      toast.error(`Failed to schedule: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: key === "hourlyLimit" || key === "minDelaySec" ? Number(e.target.value) : e.target.value })),
  });

  // Min datetime: now
  const minDateTime = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="glass-card animate-in"
        style={{ width: "100%", maxWidth: "680px", maxHeight: "90vh", overflowY: "auto", padding: "0" }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "24px 28px 20px",
            borderBottom: "1px solid var(--border)",
            position: "sticky", top: 0, background: "rgba(15,22,41,0.95)", backdropFilter: "blur(8px)", zIndex: 1,
          }}
        >
          <div>
            <h2 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
              ✍️ Compose Email Campaign
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "2px" }}>
              Schedule a bulk email with intelligent rate limiting
            </p>
          </div>
          <button
            id="close-compose"
            onClick={onClose}
            style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "20px", cursor: "pointer", padding: "4px 8px", borderRadius: "6px" }}
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: "24px 28px" }}>
          {/* Row 1: Sender */}
          <div style={{ marginBottom: "20px" }}>
            <label className="input-label" htmlFor="compose-sender">From (Sender Email)</label>
            <input id="compose-sender" type="email" className="input-field" placeholder="you@example.com" {...field("sender")} />
            {errors.sender && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.sender}</p>}
          </div>

          {/* Row 2: Subject */}
          <div style={{ marginBottom: "20px" }}>
            <label className="input-label" htmlFor="compose-subject">Subject</label>
            <input id="compose-subject" type="text" className="input-field" placeholder="Your email subject line" {...field("subject")} />
            {errors.subject && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.subject}</p>}
          </div>

          {/* Row 3: Body */}
          <div style={{ marginBottom: "20px" }}>
            <label className="input-label" htmlFor="compose-body">
              Email Body
              <span style={{ color: "var(--accent-light)", marginLeft: "8px", fontSize: "11px" }}>
                Use {"{{name}}"} for personalisation
              </span>
            </label>
            <textarea
              id="compose-body"
              className="input-field"
              rows={5}
              placeholder="Hi {{name}},&#10;&#10;I wanted to reach out about..."
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              style={{ resize: "vertical", minHeight: "120px" }}
            />
            {errors.body && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.body}</p>}
          </div>

          {/* Row 4: CSV Upload */}
          <div style={{ marginBottom: "20px" }}>
            <label className="input-label">Recipients (CSV Upload)</label>
            <CSVUpload onLeadsLoaded={setLeads} leadsCount={leads.length} />
            {errors.leads && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.leads}</p>}
          </div>

          {/* Row 5: Schedule Time */}
          <div style={{ marginBottom: "20px" }}>
            <label className="input-label" htmlFor="compose-schedule">Schedule Time</label>
            <input
              id="compose-schedule"
              type="datetime-local"
              className="input-field"
              min={minDateTime}
              value={form.scheduledAt}
              onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
            />
            {errors.scheduledAt && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.scheduledAt}</p>}
          </div>

          {/* Row 6: Rate Limiting Config */}
          <div style={{ marginBottom: "28px" }}>
            <label className="input-label">Rate Limiting Configuration</label>
            <div
              style={{
                display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px",
                background: "var(--bg-secondary)", border: "1px solid var(--border)", borderRadius: "12px", padding: "16px",
              }}
            >
              <div>
                <label className="input-label" htmlFor="compose-hourly" style={{ fontSize: "12px" }}>
                  Max emails / hour
                </label>
                <input
                  id="compose-hourly"
                  type="number"
                  min={1}
                  max={1000}
                  className="input-field"
                  value={form.hourlyLimit}
                  onChange={(e) => setForm((f) => ({ ...f, hourlyLimit: Number(e.target.value) }))}
                />
                {errors.hourlyLimit && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.hourlyLimit}</p>}
              </div>
              <div>
                <label className="input-label" htmlFor="compose-delay" style={{ fontSize: "12px" }}>
                  Min delay between sends (seconds)
                </label>
                <input
                  id="compose-delay"
                  type="number"
                  min={0}
                  max={3600}
                  className="input-field"
                  value={form.minDelaySec}
                  onChange={(e) => setForm((f) => ({ ...f, minDelaySec: Number(e.target.value) }))}
                />
                {errors.minDelaySec && <p style={{ fontSize: "12px", color: "var(--danger)", marginTop: "4px" }}>{errors.minDelaySec}</p>}
              </div>
            </div>
            <p style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "8px" }}>
              Overflow jobs are automatically rescheduled to the next hour window — never dropped.
            </p>
          </div>

          {/* Summary */}
          {leads.length > 0 && form.subject && (
            <div
              style={{
                background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)",
                borderRadius: "10px", padding: "14px 16px", marginBottom: "24px",
              }}
            >
              <p style={{ fontSize: "13px", color: "var(--accent-light)", fontWeight: 600, marginBottom: "4px" }}>📋 Campaign Summary</p>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                <strong style={{ color: "var(--text-primary)" }}>{leads.length}</strong> recipients ·{" "}
                <strong style={{ color: "var(--text-primary)" }}>{form.hourlyLimit}</strong> emails/hr ·{" "}
                <strong style={{ color: "var(--text-primary)" }}>{form.minDelaySec}s</strong> min delay
                {form.scheduledAt && (
                  <> · Fires at <strong style={{ color: "var(--text-primary)" }}>{new Date(form.scheduledAt).toLocaleString()}</strong></>
                )}
              </p>
              {leads.length > form.hourlyLimit && (
                <p style={{ fontSize: "12px", color: "var(--warning)", marginTop: "6px" }}>
                  ⚡ With {form.hourlyLimit}/hr limit, this will take ~{Math.ceil(leads.length / form.hourlyLimit)} hour(s) to complete
                </p>
              )}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" id="submit-compose" className="btn-primary" disabled={loading}>
              {loading ? (
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="dot-pulse" style={{ transform: "scale(0.7)" }}>
                    <span /><span /><span />
                  </span>
                  Scheduling...
                </span>
              ) : (
                `🚀 Schedule ${leads.length > 0 ? leads.length + " Email" + (leads.length > 1 ? "s" : "") : "Campaign"}`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
