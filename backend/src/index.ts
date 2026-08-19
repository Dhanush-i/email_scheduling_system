import "dotenv/config";
import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { prisma } from "./db/prisma";
import { closeRedis } from "./db/redis";
import { closeEmailQueue } from "./queues/emailQueue";
import { startEmailWorker, stopEmailWorker } from "./workers/emailWorker";
import scheduleRouter from "./routes/schedule";
import emailsRouter from "./routes/emails";

const app = express();

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, _res, next) => {
  console.log(`→ ${req.method} ${req.path}`);
  next();
});

// ─── Health Check ────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use("/api/schedule", scheduleRouter);
app.use("/api/emails", emailsRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("💥 Unhandled error:", err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
async function main() {
  // Test DB connection
  await prisma.$connect();
  console.log("✅ Database connected");

  // Start BullMQ worker
  startEmailWorker();

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Server running on http://localhost:${env.PORT}`);
    console.log(`   Environment: ${env.NODE_ENV}`);
    console.log(`   Worker concurrency: ${env.WORKER_CONCURRENCY}`);
  });

  // ─── Graceful Shutdown ────────────────────────────────────────────────────
  async function shutdown(signal: string) {
    console.log(`\n⚡ ${signal} received — shutting down gracefully...`);

    // Stop accepting new connections
    server.close(async () => {
      try {
        await stopEmailWorker();
        await closeEmailQueue();
        await prisma.$disconnect();
        await closeRedis();
        console.log("✅ Clean shutdown complete");
        process.exit(0);
      } catch (err) {
        console.error("❌ Shutdown error:", err);
        process.exit(1);
      }
    });

    // Force exit after 10s
    setTimeout(() => {
      console.error("❌ Forced shutdown after timeout");
      process.exit(1);
    }, 10_000);
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("❌ Fatal startup error:", err);
  process.exit(1);
});
