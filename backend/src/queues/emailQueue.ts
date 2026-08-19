import { Queue } from "bullmq";
import { getRedis } from "../db/redis";

export const EMAIL_QUEUE_NAME = "email-scheduler";

export interface EmailJobData {
  jobId: string;       // EmailJob.id from DB
  leadId: string;      // Lead.id — one BullMQ job per lead
  sender: string;
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  body: string;
  hourlyLimit: number;
  minDelaySec: number;
}

let emailQueueInstance: Queue<EmailJobData> | null = null;

export function getEmailQueue(): Queue<EmailJobData> {
  if (!emailQueueInstance) {
    emailQueueInstance = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
      connection: getRedis(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: {
          age: 60 * 60 * 24 * 7, // keep for 7 days
          count: 500,
        },
        removeOnFail: {
          age: 60 * 60 * 24 * 30, // keep failures 30 days
        },
      },
    });
  }
  return emailQueueInstance;
}

export async function closeEmailQueue(): Promise<void> {
  if (emailQueueInstance) {
    await emailQueueInstance.close();
    emailQueueInstance = null;
  }
}
