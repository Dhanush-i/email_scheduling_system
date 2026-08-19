"use client";

import { useEffect, useState } from "react";
import { api, EmailJob } from "@/lib/api";
import { LoadingCards } from "@/components/UI/LoadingCards";
import { EmptyState } from "@/components/UI/EmptyState";
import { EmailJobCard } from "@/components/Dashboard/EmailJobCard";
import toast from "react-hot-toast";

export function SentTab() {
  const [jobs, setJobs] = useState<EmailJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const fetchJobs = async (p = 1) => {
    try {
      setLoading(true);
      const res = await api.getEmails("completed", p);
      setJobs(res.jobs);
      setTotal(res.pagination.total);
    } catch (err) {
      toast.error(`Failed to load sent emails: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs(page);
    const interval = setInterval(() => fetchJobs(page), 15000);
    return () => clearInterval(interval);
  }, [page]);

  if (loading && jobs.length === 0) return <LoadingCards />;

  if (!loading && jobs.length === 0) {
    return (
      <EmptyState
        icon="✅"
        title="No sent emails yet"
        description="Once your scheduled campaigns complete, they'll appear here with delivery details."
      />
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
        <span style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
          {total} campaign{total !== 1 ? "s" : ""} completed
        </span>
        {loading && (
          <div className="dot-pulse" style={{ transform: "scale(0.7)" }}>
            <span /><span /><span />
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        {jobs.map((job) => (
          <EmailJobCard key={job.id} job={job} showStats />
        ))}
      </div>

      {total > 20 && (
        <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "32px" }}>
          <button className="btn-secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            ← Previous
          </button>
          <span style={{ color: "var(--text-secondary)", fontSize: "14px", alignSelf: "center" }}>
            Page {page}
          </span>
          <button className="btn-secondary" onClick={() => setPage((p) => p + 1)} disabled={jobs.length < 20}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
