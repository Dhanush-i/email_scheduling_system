import dotenv from "dotenv";
dotenv.config();

import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  WORKER_CONCURRENCY: z.coerce.number().min(1).default(5),
  MIN_DELAY_SECONDS: z.coerce.number().min(0).default(10),
  DEFAULT_HOURLY_LIMIT: z.coerce.number().min(1).default(20),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
