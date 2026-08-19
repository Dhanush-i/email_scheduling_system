"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ScheduledTab } from "@/components/Dashboard/ScheduledTab";
import { SentTab } from "@/components/Dashboard/SentTab";
import { ComposeModal } from "@/components/Compose/ComposeModal";

type Tab = "scheduled" | "sent";

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("scheduled");
  const [composeOpen, setComposeOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="dot-pulse">
          <span /><span /><span />
        </div>
      </div>
    );
  }

  if (!session) return null;

  const handleScheduled = () => {
    setComposeOpen(false);
    setRefreshKey((k) => k + 1);
    setActiveTab("scheduled");
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-primary)" }}>
      {/* Background orbs */}
      <div style={{ position: "fixed", top: "10%", left: "5%", width: "400px", height: "400px", background: "radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "10%", right: "5%", width: "300px", height: "300px", background: "radial-gradient(circle, rgba(139,92,246,0.06) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      {/* Navbar */}
      <nav
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          borderBottom: "1px solid var(--border)",
          background: "rgba(5,7,18,0.85)",
          backdropFilter: "blur(12px)",
          padding: "0 32px",
        }}
      >
        <div style={{ maxWidth: "1280px", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: "64px" }}>
          {/* Brand */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "36px", height: "36px", borderRadius: "10px",
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "18px",
                boxShadow: "0 0 16px rgba(99,102,241,0.3)",
              }}
            >
              📬
            </div>
            <span style={{ fontWeight: 700, fontSize: "18px", color: "var(--text-primary)" }}>
              OutboxLabs
            </span>
          </div>

          {/* Right side */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button id="compose-btn" className="btn-primary pulse-glow" onClick={() => setComposeOpen(true)}>
              + Compose
            </button>

            {/* User avatar */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {session.user?.image && (
                <img
                  src={session.user.image}
                  alt="avatar"
                  style={{ width: "34px", height: "34px", borderRadius: "50%", border: "2px solid var(--border-light)" }}
                />
              )}
              <div>
                <p style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.2 }}>
                  {session.user?.name?.split(" ")[0]}
                </p>
                <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>{session.user?.email}</p>
              </div>
              <button
                id="signout-btn"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="btn-secondary"
                style={{ padding: "6px 14px", fontSize: "12px" }}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main style={{ maxWidth: "1280px", margin: "0 auto", padding: "32px 32px" }}>
        {/* Page header */}
        <div style={{ marginBottom: "32px" }}>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "var(--text-primary)", marginBottom: "6px" }}>
            Email Dashboard
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
            Schedule, track, and manage your email campaigns with intelligent rate limiting
          </p>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "4px",
            width: "fit-content",
            marginBottom: "28px",
          }}
        >
          {(["scheduled", "sent"] as Tab[]).map((tab) => (
            <button
              key={tab}
              id={`tab-${tab}`}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "8px 22px",
                borderRadius: "8px",
                border: "none",
                background: activeTab === tab ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "transparent",
                color: activeTab === tab ? "white" : "var(--text-secondary)",
                fontWeight: activeTab === tab ? 600 : 500,
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s ease",
                boxShadow: activeTab === tab ? "0 0 16px rgba(99,102,241,0.3)" : "none",
                textTransform: "capitalize",
              }}
            >
              {tab === "scheduled" ? "📅 Scheduled" : "✅ Sent"}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === "scheduled" ? (
          <ScheduledTab key={`scheduled-${refreshKey}`} />
        ) : (
          <SentTab key={`sent-${refreshKey}`} />
        )}
      </main>

      {/* Compose Modal */}
      {composeOpen && (
        <ComposeModal
          onClose={() => setComposeOpen(false)}
          onScheduled={handleScheduled}
        />
      )}
    </div>
  );
}
