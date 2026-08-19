import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";

const router = Router();

// ─── GET /api/emails ─────────────────────────────────────────────────────────
// Query params: status (scheduled|processing|completed|failed), page, limit
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const QuerySchema = z.object({
    status: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  });

  const parsed = QuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query params", details: parsed.error.flatten() });
    return;
  }

  const { status, page, limit } = parsed.data;
  const skip = (page - 1) * limit;

  try {
    const where = status ? { status } : {};

    const [jobs, total] = await Promise.all([
      prisma.emailJob.findMany({
        where,
        orderBy: { scheduledAt: "desc" },
        skip,
        take: limit,
        include: {
          leads: {
            select: {
              id: true,
              email: true,
              name: true,
              status: true,
              sentAt: true,
              errorMsg: true,
            },
          },
        },
      }),
      prisma.emailJob.count({ where }),
    ]);

    res.json({
      jobs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("❌ List emails error:", message);
    res.status(500).json({ error: message });
  }
});

// ─── GET /api/emails/:id ─────────────────────────────────────────────────────
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const job = await prisma.emailJob.findUnique({
      where: { id: req.params.id },
      include: { leads: true },
    });

    if (!job) {
      res.status(404).json({ error: "Email job not found" });
      return;
    }

    res.json(job);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: message });
  }
});

// ─── DELETE /api/emails/:id ──────────────────────────────────────────────────
router.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const job = await prisma.emailJob.findUnique({
      where: { id: req.params.id },
    });

    if (!job) {
      res.status(404).json({ error: "Email job not found" });
      return;
    }

    if (job.status === "processing") {
      res.status(409).json({ error: "Cannot cancel a job that is currently processing" });
      return;
    }

    await prisma.emailJob.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: "Email job deleted" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: message });
  }
});

export default router;
