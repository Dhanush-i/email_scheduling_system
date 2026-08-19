const API_BASE = "";

export interface Lead {
  id: string;
  email: string;
  name?: string;
  status: "pending" | "sent" | "failed";
  sentAt?: string;
  errorMsg?: string;
}

export interface EmailJob {
  id: string;
  sender: string;
  subject: string;
  body: string;
  scheduledAt: string;
  status: "scheduled" | "processing" | "completed" | "failed";
  hourlyLimit: number;
  minDelaySec: number;
  totalLeads: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
  leads: Lead[];
}

export interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface EmailsResponse {
  jobs: EmailJob[];
  pagination: PaginationInfo;
}

export interface SchedulePayload {
  sender: string;
  subject: string;
  body: string;
  scheduledAt: string;
  hourlyLimit: number;
  minDelaySec: number;
  leads: { email: string; name?: string }[];
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  getEmails: (status?: string, page = 1, limit = 20): Promise<EmailsResponse> => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) params.set("status", status);
    return apiFetch(`/api/emails?${params}`);
  },

  getEmail: (id: string): Promise<EmailJob> => apiFetch(`/api/emails/${id}`),

  scheduleEmail: (payload: SchedulePayload): Promise<{ jobId: string; totalLeads: number }> =>
    apiFetch("/api/schedule", { method: "POST", body: JSON.stringify(payload) }),

  deleteEmail: (id: string): Promise<void> =>
    apiFetch(`/api/emails/${id}`, { method: "DELETE" }),
};
