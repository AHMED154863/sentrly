import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../../config/env';
import { logger } from '../../common/utils/logger';

export interface NotificationJob {
  centreId: string;
  notificationId: string;
}

export type JobHandler = (job: NotificationJob) => Promise<void>;

export interface NotificationQueue {
  readonly driver: 'bullmq' | 'inline';
  enqueue(job: NotificationJob): Promise<void>;
  start(handler: JobHandler): Promise<void>;
  close(): Promise<void>;
}

/**
 * The real queue from the spec: Redis + BullMQ, 5 attempts, exponential backoff
 * starting at 2s, keep the last 1000 completed jobs and never drop a failed one.
 * The job id is stable per notification, so the same event cannot be queued twice.
 */
function createBullmqQueue(): NotificationQueue {
  if (!env.REDIS_URL) {
    throw new Error('REDIS_URL is required when QUEUE_DRIVER=bullmq');
  }

  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const queue = new Queue('notifications', {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: false,
    },
  });
  let worker: Worker | undefined;

  return {
    driver: 'bullmq',
    async enqueue(job) {
      await queue.add('send', job, { jobId: `${job.centreId}-${job.notificationId}` });
    },
    async start(handler) {
      worker = new Worker('notifications', async (job) => handler(job.data as NotificationJob), {
        connection,
        concurrency: 5,
      });
      worker.on('failed', (job, error) => {
        logger.warn('notification_job_failed', { jobId: job?.id, error: error.message });
      });
    },
    async close() {
      await worker?.close();
      await queue.close();
      await connection.quit();
    },
  };
}

/**
 * Development and test driver: same handler, same retry policy, no Redis.
 * It exists so `npm test` and a laptop without Redis can run the full flow.
 * Production uses QUEUE_DRIVER=bullmq.
 */
function createInlineQueue(): NotificationQueue {
  let handler: JobHandler | undefined;

  const run = async (job: NotificationJob, maxAttempts: number, baseDelayMs: number) => {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await handler?.(job);
        return;
      } catch (error) {
        if (attempt === maxAttempts) {
          logger.warn('notification_inline_failed', {
            notificationId: job.notificationId,
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        if (baseDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
        }
      }
    }
  };

  return {
    driver: 'inline',
    async enqueue(job) {
      await run(job, env.QUEUE_MAX_ATTEMPTS, env.QUEUE_RETRY_DELAY_MS);
    },
    async start(next) {
      handler = next;
    },
    async close() {
      handler = undefined;
    },
  };
}

let instance: NotificationQueue | undefined;

export function getNotificationQueue(): NotificationQueue {
  if (!instance) {
    instance = env.QUEUE_DRIVER === 'bullmq' ? createBullmqQueue() : createInlineQueue();
  }
  return instance;
}

export async function resetNotificationQueue(): Promise<void> {
  await instance?.close();
  instance = undefined;
}
