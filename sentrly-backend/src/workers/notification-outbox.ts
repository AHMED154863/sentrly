import { Types } from 'mongoose';
import { logger } from '../common/utils/logger';
import { systemTenant } from '../common/tenant/system-context';
import { getNotificationQueue } from '../infrastructure/queue/notification.queue';
import { Notification } from '../modules/notifications/notification.model';
import { NotificationRepository } from '../modules/notifications/notification.repository';

export interface OutboxOptions {
  /** A row untouched for this long is considered lost and is re-queued. Doubles as the backoff. */
  staleAfterMs?: number;
  /** Rows handled per run, so one repair never turns into an unbounded burst. */
  batchSize?: number;
  /** Hard stop for a run, in milliseconds. */
  timeBudgetMs?: number;
  /** Limit the sweep to one centre. The manual endpoint always passes this. */
  centreId?: string;
}

export interface OutboxResult {
  scanned: number;
  requeued: number;
  exhausted: number;
  skipped: number;
}

const DEFAULTS = { staleAfterMs: 120_000, batchSize: 50, timeBudgetMs: 5_000 };

/**
 * The repair loop for the notification queue.
 *
 * Creating a notification writes the row and then enqueues a job. If the process
 * dies, or Redis is down at that moment, the row stays `pending` and nothing would
 * ever pick it up. A `processing` row has the same problem after a crash: the worker
 * never came back to finish it.
 *
 * This sweep finds those rows and hands them to the queue again. It is safe to run
 * as often as you like:
 * - the worker skips a row that is already `sent`, so a repair cannot deliver twice;
 * - the queue job id is stable per notification, so BullMQ does not stack duplicates;
 * - the event key is unique per centre, so the same event cannot become two messages;
 * - a row that has spent all its attempts is marked `failed` instead of retried forever.
 *
 * The selection is deliberately platform-wide (a sweep cannot be tenant-scoped, that is
 * the whole point), but it selects only ids and centreId, and every write goes through a
 * repository scoped to that row's own centre.
 */
export async function repairPendingNotifications(options: OutboxOptions = {}): Promise<OutboxResult> {
  const { staleAfterMs, batchSize, timeBudgetMs, centreId } = { ...DEFAULTS, ...options };
  const startedAt = Date.now();
  const cutoff = new Date(startedAt - staleAfterMs);

  const rows = await Notification.find({
    status: { $in: ['pending', 'processing'] },
    scheduledFor: { $lte: new Date() },
    updatedAt: { $lte: cutoff },
    ...(centreId ? { centreId: new Types.ObjectId(centreId) } : {}),
  })
    .select('_id centreId attempts maxAttempts')
    .sort({ updatedAt: 1 })
    .limit(batchSize)
    .lean()
    .exec();

  const result: OutboxResult = { scanned: rows.length, requeued: 0, exhausted: 0, skipped: 0 };
  const queue = getNotificationQueue();

  for (const row of rows) {
    if (Date.now() - startedAt > timeBudgetMs) {
      result.skipped += 1;
      continue;
    }

    const centreId = (row as unknown as { centreId: Types.ObjectId }).centreId.toString();
    const notificationId = (row as unknown as { _id: Types.ObjectId })._id.toString();
    const attempts = (row as unknown as { attempts: number }).attempts ?? 0;
    const maxAttempts = (row as unknown as { maxAttempts: number }).maxAttempts ?? 5;
    const tenant = systemTenant(centreId);
    const repository = new NotificationRepository(tenant);

    if (attempts >= maxAttempts) {
      await repository.updateById(notificationId, {
        status: 'failed',
        lastError: 'outbox_attempts_exhausted',
      });
      result.exhausted += 1;
      continue;
    }

    await repository.updateById(notificationId, { status: 'pending' });
    await queue.enqueue({ centreId, notificationId });
    result.requeued += 1;
  }

  if (result.requeued > 0 || result.exhausted > 0) {
    logger.info('notification_outbox_repair', { ...result });
  }

  return result;
}

let timer: NodeJS.Timeout | undefined;

/** Started with the server; the interval is the slowest bound, not the only one. */
export function startNotificationOutbox(intervalMs: number): void {
  if (timer) {
    return;
  }
  timer = setInterval(() => {
    repairPendingNotifications().catch((error) => {
      logger.warn('notification_outbox_failed', {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }, intervalMs);
  timer.unref?.();
}

export function stopNotificationOutbox(): void {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}
