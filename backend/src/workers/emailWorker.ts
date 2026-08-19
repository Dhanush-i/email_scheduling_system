import { Worker, Job } from "bullmq";
import IORedis from "ioredis";
import { env } from "../config/env";
import { getRedis } from "../db/redis";
import { prisma } from "../db/prisma";
import { EMAIL_QUEUE_NAME, EmailJobData, getEmailQueue } from "../queues/emailQueue";
import { sendEmail } from "../services/ethereal";

// ─── Redis Rate Limit Keys ─────────────────────────────────────────────────
// Key: rate:{sender}:{hourBucket}  → integer count of emails sent this hour
// Key: lastSent:{sender}           → unix ms timestamp of last send

function getHourBucket(): number {
  // Returns a number like 20260819_18 (YYYYMMDD_HH) so it resets each hour
  const now = new Date();
  return parseInt(
    `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(
      now.getUTCDate()
    ).padStart(2, "0")}${String(now.getUTCHours()).padStart(2, "0")}`
  );
}

function getRateLimitKey(sender: string): string {
  return `rate:${sender}:${getHourBucket()}`;
}

function getLastSentKey(sender: string): string {
  return `lastSent:${sender}`;
}

// Milliseconds until the start of the next UTC hour
function msUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
  return nextHour.getTime() - now.getTime();
}

// ─── Rate Check & Enforcement ──────────────────────────────────────────────
async function checkAndEnforceRateLimit(
  redis: IORedis,
  sender: string,
  hourlyLimit: number,
  minDelaySec: number
): Promise<{ allowed: boolean; rescheduleDelayMs?: number; reason?: string }> {
  const rateKey = getRateLimitKey(sender);
  const lastSentKey = getLastSentKey(sender);

  // --- Minimum delay check ---
  const lastSentRaw = await redis.get(lastSentKey);
  if (lastSentRaw) {
    const lastSentMs = parseInt(lastSentRaw, 10);
    const elapsedMs = Date.now() - lastSentMs;
    const minDelayMs = minDelaySec * 1000;

    if (elapsedMs < minDelayMs) {
      const rescheduleDelayMs = minDelayMs - elapsedMs + 50; // +50ms buffer
      return {
        allowed: false,
        rescheduleDelayMs,
        reason: `min_delay (${minDelaySec}s not elapsed; ${Math.round(elapsedMs / 1000)}s since last send)`,
      };
    }
  }

  // --- Hourly rate limit check ---
  // Use Redis INCR atomically. If over limit, revert and reschedule to next hour.
  const current = await redis.incr(rateKey);

  // Set TTL on first increment (persist through next hour rollover)
  if (current === 1) {
    await redis.expire(rateKey, 7200); // 2 hours safety margin
  }

  if (current > hourlyLimit) {
    // Revert the increment — this job won't send this hour
    await redis.decr(rateKey);
    const delayMs = msUntilNextHour() + 100; // +100ms buffer past hour boundary
    return {
      allowed: false,
      rescheduleDelayMs: delayMs,
      reason: `hourly_limit (${current - 1}/${hourlyLimit} already sent this hour)`,
    };
  }

  return { allowed: true };
}

// ─── Worker Processor ──────────────────────────────────────────────────────
async function processEmailJob(job: Job<EmailJobData>): Promise<void> {
  const redis = getRedis();
  const queue = getEmailQueue();
  const { jobId, leadId, sender, recipientEmail, recipientName, subject, body, hourlyLimit, minDelaySec } =
    job.data;

  console.log(`⚙️  Processing job ${job.id} → ${recipientEmail}`);

  // ── Rate limit check ──────────────────────────────────────────────────
  const rateCheck = await checkAndEnforceRateLimit(redis, sender, hourlyLimit, minDelaySec);

  if (!rateCheck.allowed) {
    console.warn(
      `⏳ Rate limited [${rateCheck.reason}] — rescheduling ${recipientEmail} in ${Math.round(
        (rateCheck.rescheduleDelayMs ?? 0) / 1000
      )}s`
    );

    // Re-add job to queue with the computed delay (NOT dropped)
    await queue.add(
      `email:${jobId}:${leadId}`,
      job.data,
      {
        delay: rateCheck.rescheduleDelayMs,
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: { age: 60 * 60 * 24 * 7, count: 500 },
        removeOnFail: { age: 60 * 60 * 24 * 30 },
      }
    );

    // Current job completes successfully (we've re-queued it)
    return;
  }

  // ── Actually send the email ────────────────────────────────────────────
  try {
    // Personalise body: replace {{name}} with recipient name
    const personalisedBody = body.replace(/\{\{name\}\}/gi, recipientName ?? recipientEmail.split("@")[0]);

    const { messageId, previewUrl } = await sendEmail({
      from: sender,
      to: recipientEmail,
      subject,
      html: `<div style="font-family: sans-serif; line-height: 1.6;">${personalisedBody}</div>`,
    });

    // Mark lastSent timestamp in Redis
    await redis.set(getLastSentKey(sender), Date.now().toString());

    // Update Lead in DB
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "sent",
        sentAt: new Date(),
      },
    });

    // Increment sentCount on EmailJob
    await prisma.emailJob.update({
      where: { id: jobId },
      data: {
        sentCount: { increment: 1 },
      },
    });

    // Check if all leads done → mark job completed
    const emailJob = await prisma.emailJob.findUnique({
      where: { id: jobId },
      select: { totalLeads: true, sentCount: true, failedCount: true },
    });

    if (emailJob && emailJob.sentCount + emailJob.failedCount >= emailJob.totalLeads) {
      await prisma.emailJob.update({
        where: { id: jobId },
        data: { status: "completed" },
      });
      console.log(`✅ EmailJob ${jobId} fully completed`);
    }

    console.log(`✅ Sent to ${recipientEmail} | msgId=${messageId} | preview=${previewUrl}`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌ Failed to send to ${recipientEmail}: ${message}`);

    // Revert the rate limit counter since we didn't actually send
    const rateKey = getRateLimitKey(sender);
    await redis.decr(rateKey);

    // Mark lead as failed in DB
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "failed",
        errorMsg: message,
      },
    });

    await prisma.emailJob.update({
      where: { id: jobId },
      data: { failedCount: { increment: 1 } },
    });

    // Re-throw so BullMQ handles retries with backoff
    throw err;
  }
}

// ─── Worker Bootstrap ──────────────────────────────────────────────────────
let workerInstance: Worker<EmailJobData> | null = null;

export function startEmailWorker(): Worker<EmailJobData> {
  if (workerInstance) return workerInstance;

  // BullMQ workers need a dedicated IORedis connection (maxRetriesPerRequest: null)
  const workerRedis = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });

  workerInstance = new Worker<EmailJobData>(EMAIL_QUEUE_NAME, processEmailJob, {
    connection: workerRedis,
    concurrency: env.WORKER_CONCURRENCY,
    // Automatically extend lock if processing takes long
    lockDuration: 30000,
  });

  workerInstance.on("completed", (job) => {
    console.log(`✅ BullMQ job ${job.id} completed`);
  });

  workerInstance.on("failed", (job, err) => {
    console.error(`❌ BullMQ job ${job?.id} failed: ${err.message}`);
  });

  workerInstance.on("error", (err) => {
    console.error(`❌ Worker error: ${err.message}`);
  });

  console.log(`🚀 Email worker started (concurrency=${env.WORKER_CONCURRENCY})`);
  return workerInstance;
}

export async function stopEmailWorker(): Promise<void> {
  if (workerInstance) {
    await workerInstance.close();
    workerInstance = null;
    console.log("🛑 Email worker stopped");
  }
}
