import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { getEmailQueue } from "../queues/emailQueue";
import type { EmailJobData } from "../queues/emailQueue";
import { env } from "../config/env";

const router = Router();

// ─── Zod Schemas ────────────────────────────────────────────────────────────

const LeadSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
});

const ScheduleRequestSchema = z.object({
  sender: z.string().email({ message: "sender must be a valid email" }),
  subject: z.string().min(1, "subject is required"),
  body: z.string().min(1, "body is required"),
  scheduledAt: z.string().datetime({ message: "scheduledAt must be ISO 8601 datetime" }),
  hourlyLimit: z.coerce.number().int().min(1).default(env.DEFAULT_HOURLY_LIMIT),
  minDelaySec: z.coerce.number().int().min(0).default(env.MIN_DELAY_SECONDS),
  leads: z.array(LeadSchema).min(1, "at least one lead is required"),
});

// ─── POST /api/schedule ─────────────────────────────────────────────────────
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const parsed = ScheduleRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { sender, subject, body, scheduledAt, hourlyLimit, minDelaySec, leads } = parsed.data;

  const scheduledDate = new Date(scheduledAt);
  const now = new Date();
  const delayMs = Math.max(0, scheduledDate.getTime() - now.getTime());

  try {
    // ── Create EmailJob in DB ──────────────────────────────────────────────
    const emailJob = await prisma.emailJob.create({
      data: {
        sender,
        subject,
        body,
        scheduledAt: scheduledDate,
        hourlyLimit,
        minDelaySec,
        totalLeads: leads.length,
        status: "scheduled",
        leads: {
          create: leads.map((l) => ({
            email: l.email,
            name: l.name,
            status: "pending",
          })),
        },
      },
      include: { leads: true },
    });

    // ── Enqueue one BullMQ job per lead ────────────────────────────────────
    const queue = getEmailQueue();

    const addedJobs = await Promise.all(
      emailJob.leads.map((lead) => {
        const jobData: EmailJobData = {
          jobId: emailJob.id,
          leadId: lead.id,
          sender,
          recipientEmail: lead.email,
          recipientName: lead.name ?? undefined,
          subject,
          body,
          hourlyLimit,
          minDelaySec,
        };

        return queue.add(`email:${emailJob.id}:${lead.id}`, jobData, {
          delay: delayMs,
          jobId: `email:${emailJob.id}:${lead.id}`, // idempotency: prevents duplicate if same job re-added
        });
      })
    );

    // Store first bullJobId as reference
    await prisma.emailJob.update({
      where: { id: emailJob.id },
      data: { bullJobId: addedJobs[0]?.id ?? null },
    });

    res.status(201).json({
      success: true,
      jobId: emailJob.id,
      totalLeads: leads.length,
      scheduledAt: scheduledDate.toISOString(),
      delayMs,
      message: `Scheduled ${leads.length} email(s) to fire at ${scheduledDate.toISOString()}`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("❌ Schedule error:", message);
    res.status(500).json({ error: message });
  }
});

export default router;
