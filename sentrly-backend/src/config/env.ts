import dotenv from 'dotenv';
import { z } from 'zod';

// Tests set their own environment (see tests/env.ts) and must not read a local .env file.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config();
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  // Notifications queue. `inline` runs the same worker in-process, for dev and tests.
  QUEUE_DRIVER: z.enum(['inline', 'bullmq']).default('inline'),
  REDIS_URL: z.string().optional(),
  QUEUE_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  QUEUE_RETRY_DELAY_MS: z.coerce.number().int().min(0).default(500),
  // Outbox repair: how often the sweep runs, and how long a row must sit untouched
  // before it is considered lost and re-queued.
  OUTBOX_INTERVAL_MS: z.coerce.number().int().min(1000).default(60000),
  OUTBOX_STALE_AFTER_MS: z.coerce.number().int().min(1000).default(120000),
  OUTBOX_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(50),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast: a missing secret must never turn into a silent default in production.
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
