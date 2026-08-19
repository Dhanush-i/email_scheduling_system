import IORedis from "ioredis";
import { env } from "../config/env";

let redisInstance: IORedis | null = null;

export function getRedis(): IORedis {
  if (!redisInstance) {
    redisInstance = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null, // Required by BullMQ
      enableReadyCheck: false,
    });

    redisInstance.on("error", (err) => {
      console.error("❌ Redis connection error:", err.message);
    });

    redisInstance.on("connect", () => {
      console.log("✅ Redis connected");
    });
  }
  return redisInstance;
}

export async function closeRedis(): Promise<void> {
  if (redisInstance) {
    await redisInstance.quit();
    redisInstance = null;
  }
}
