"use client";

import { useState } from "react";
import { EmailJob } from "@/lib/api";
import { format } from "date-fns";

interface EmailJobCardProps {
  job: EmailJob;
  onDelete?: (id: string) => void;
  showStats?: boolean;
}

export function EmailJobCard({ job, onDelete, showStats = false }: EmailJobCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const sentPct = job.totalLeads > 0 ? Math.round((job.sentCount / job.totalLeads) * 100) : 0;
  const failedPct = job.totalLeads > 0 ? Math.round((job.failedCount / job.totalLeads) * 100) : 0;

  const statusClass = {
    scheduled: "badge-scheduled",
    processing: "badge-processing",
    completed: "badge-completed",
    failed: "badge-failed",
  }[job.status] ?? "badge-pending";

  const statusDot = {
    scheduled: "🔵",
    processing: "🟡",
    completed: "🟢",
    failed: "🔴",
  }[job.status] ?? "⚪";

  return (
    <div
      className="glass-card animate-in"
      style={{ overflow: "hidden", transition: "box-shadow 0.2s" }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 0 24px rgba(99,102,241,0.12)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "none"; }}
    >
      {/* Card header */}
      <div style={{ padding: "20px 24px", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Subject + badge */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px", flexWrap: "wrap" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
              {job.subject}
            </h3>
            <span className={`badge ${statusClass}`}>
              {statusDot} {job.status}
            </span>
          </div>

          {/* Meta info */}
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              📨 {job.sender}
            </span>
            <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              👥 {job.totalLeads} recipient{job.totalLeads !== 1 ? "s" : ""}
            </span>
            <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              🕐 {format(new Date(job.scheduledAt), "MMM dd, yyyy HH:mm")}
            </span>
            <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              ⚡ {job.hourlyLimit}/hr · {job.minDelaySec}s delay
            </span>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
          <button
            id={`expand-${job.id}`}
            className="btn-secondary"
            style={{ padding: "6px 14px", fontSize: "12px" }}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? "▲ Collapse" : "▼ Details"}
          </button>

          {onDelete && job.status === "scheduled" && (
            confirming ? (
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  className="btn-primary"
                  style={{ padding: "6px 12px", fontSize: "12px", background: "var(--danger)", boxShadow: "none" }}
                  onClick={() => { onDelete(job.id); setConfirming(false); }}
                >
                  Confirm
                </button>
                <button className="btn-secondary" style={{ padding: "6px 12px", fontSize: "12px" }} onClick={() => setConfirming(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                id={`cancel-${job.id}`}
                className="btn-secondary"
                style={{ padding: "6px 14px", fontSize: "12px", color: "var(--danger)", borderColor: "rgba(244,63,94,0.3)" }}
                onClick={() => setConfirming(true)}
              >
                Cancel
              </button>
            )
          )}
        </div>
      </div>

      {/* Progress bar */}
      {(showStats || job.status === "processing") && (
        <div style={{ padding: "0 24px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              Delivery progress
            </span>
            <span style={{ fontSize: "12px", color: "var(--accent-light)", fontWeight: 600 }}>
              {job.sentCount}/{job.totalLeads} sent
            </span>
          </div>
          <div style={{ height: "6px", background: "var(--bg-secondary)", borderRadius: "3px", overflow: "hidden" }}>
            <div style={{ display: "flex", height: "100%", borderRadius: "3px", overflow: "hidden" }}>
              {sentPct > 0 && (
                <div style={{ width: `${sentPct}%`, background: "linear-gradient(90deg, #22c55e, #4ade80)", transition: "width 0.5s ease" }} />
              )}
              {failedPct > 0 && (
                <div style={{ width: `${failedPct}%`, background: "var(--danger)", transition: "width 0.5s ease" }} />
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: "16px", marginTop: "8px" }}>
            <span style={{ fontSize: "11px", color: "#4ade80" }}>✓ {job.sentCount} sent ({sentPct}%)</span>
            {job.failedCount > 0 && (
              <span style={{ fontSize: "11px", color: "var(--danger)" }}>✗ {job.failedCount} failed ({failedPct}%)</span>
            )}
          </div>
        </div>
      )}

      {/* Expanded leads list */}
      {expanded && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "16px 24px" }}>
          <p style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "12px" }}>
            Recipients
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "240px", overflowY: "auto" }}>
            {job.leads.map((lead) => {
              const leadClass = { sent: "badge-sent", failed: "badge-failed", pending: "badge-pending" }[lead.status] ?? "badge-pending";
              return (
                <div
                  key={lead.id}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: "var(--bg-secondary)", borderRadius: "8px" }}
                >
                  <div>
                    <span style={{ fontSize: "13px", color: "var(--text-primary)" }}>{lead.name || lead.email}</span>
                    {lead.name && <span style={{ fontSize: "11px", color: "var(--text-muted)", marginLeft: "8px" }}>{lead.email}</span>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    {lead.sentAt && (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {format(new Date(lead.sentAt), "HH:mm:ss")}
                      </span>
                    )}
                    <span className={`badge ${leadClass}`}>{lead.status}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Email body preview */}
          <div style={{ marginTop: "16px" }}>
            <p style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "8px" }}>Email body</p>
            <div
              style={{
                background: "var(--bg-secondary)", border: "1px solid var(--border)", borderRadius: "8px",
                padding: "12px 14px", fontSize: "13px", color: "var(--text-secondary)",
                maxHeight: "120px", overflowY: "auto", lineHeight: 1.6, whiteSpace: "pre-wrap",
              }}
              dangerouslySetInnerHTML={{ __html: job.body }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
