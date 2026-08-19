# 📬 OutboxLabs — Email Scheduling System

A full-stack email scheduling system with BullMQ queuing, Redis rate limiting, PostgreSQL persistence, Google OAuth, and an Ethereal Email preview transport.

## Architecture

```
frontend (Next.js 14)   →   backend (Express + BullMQ)   →   PostgreSQL + Redis
     Google OAuth               Rate Limiter Worker              Ethereal SMTP
```

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 App Router · Tailwind CSS · TypeScript |
| Auth | NextAuth.js · Google OAuth 2.0 |
| Backend | Express · TypeScript · Zod validation |
| Queue | BullMQ · Redis (ioredis) |
| Database | PostgreSQL · Prisma ORM |
| Email | Nodemailer · Ethereal Email (fake SMTP) |
| Infra | Docker Compose |

---

## Quick Start

### 1. Prerequisites

- Node.js 18+
- Docker Desktop (running)

### 2. Start Infrastructure

```bash
docker compose up -d
```

Starts PostgreSQL on `:5432` and Redis on `:6379`.

### 3. Configure Environment

**Backend** (`backend/.env` — already created with Docker defaults):
```env
DATABASE_URL="postgresql://emailscheduler:emailscheduler_pass@localhost:5432/emailscheduler"
REDIS_URL="redis://localhost:6379"
PORT=4000
WORKER_CONCURRENCY=5
MIN_DELAY_SECONDS=10
DEFAULT_HOURLY_LIMIT=20
```

**Frontend** (`frontend/.env.local`):
```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_32_char_secret_here

# Get from https://console.cloud.google.com → OAuth 2.0 Credentials
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

NEXT_PUBLIC_API_URL=http://localhost:4000
```

### 4. Set Up Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project → APIs & Services → Credentials → OAuth 2.0 Client ID
3. Application type: **Web application**
4. Add Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
5. Copy Client ID and Secret to `frontend/.env.local`

### 5. Run Migrations

```bash
cd backend
npx prisma migrate dev --name init
```

### 6. Start Servers

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

- Backend: http://localhost:4000
- Frontend: http://localhost:3000

---

## API Reference

### `POST /api/schedule`

Schedule a bulk email campaign.

```json
{
  "sender": "you@example.com",
  "subject": "Hello {{name}}",
  "body": "<p>Hi {{name}}, ...</p>",
  "scheduledAt": "2026-08-20T09:00:00.000Z",
  "hourlyLimit": 20,
  "minDelaySec": 10,
  "leads": [
    { "email": "alice@example.com", "name": "Alice" },
    { "email": "bob@example.com", "name": "Bob" }
  ]
}
```

Response `201`:
```json
{
  "success": true,
  "jobId": "uuid",
  "totalLeads": 2,
  "scheduledAt": "...",
  "delayMs": 86400000
}
```

### `GET /api/emails`

Query params: `status` (scheduled|processing|completed|failed), `page`, `limit`

### `GET /api/emails/:id`

Get single job with all leads.

### `DELETE /api/emails/:id`

Cancel a scheduled job.

### `GET /health`

Health check endpoint.

---

## Rate Limiting Design

The worker uses **Redis-based rate limiting** (not in-memory) for crash-safety:

```
Key: rate:{sender}:{YYYYMMDDHH}    → atomic counter per sender per UTC hour
Key: lastSent:{sender}             → timestamp of last successful send
```

**Overflow behavior**: If `count > hourlyLimit`, the current job is re-queued with a delay to the **start of the next UTC hour** — it is never dropped.

**Min delay**: If `now - lastSent < minDelaySec`, the job is re-queued with the remaining wait time.

Both checks survive server restarts because state lives in Redis.

---

## Features

- ✅ **Crash-safe scheduling** — BullMQ + Redis persists jobs across restarts
- ✅ **No duplicates** — BullMQ `jobId` idempotency prevents double-scheduling
- ✅ **Rate limiting** — Redis sliding window, max emails/hr/sender
- ✅ **Overflow rescheduling** — Over-limit jobs moved to next hour, not dropped
- ✅ **Min delay enforcement** — Configurable seconds between sends
- ✅ **Configurable concurrency** — `WORKER_CONCURRENCY` env var
- ✅ **Personalisation** — `{{name}}` template replacement per recipient
- ✅ **CSV upload** — Flexible column detection (email, name)
- ✅ **Ethereal SMTP** — Email preview URLs logged to console
- ✅ **Real Google OAuth** — via NextAuth.js
- ✅ **Live dashboard** — Auto-refreshes every 15 seconds
- ✅ **Progress tracking** — Per-lead sent/failed status
- ✅ **Graceful shutdown** — Drains worker before exit
