import { systemTenant } from '../common/tenant/system-context';
import { logger } from '../common/utils/logger';
import { getProvider } from '../infrastructure/providers/notification.providers';
import { NotificationAttemptRepository, NotificationRepository } from '../modules/notifications/notification.repository';
import type { NotificationJob } from '../infrastructure/queue/notification.queue';

/**
 * One job = one attempt at delivering one notification.
 *
 * Rules this function enforces:
 * - a notification that is already sent is never sent again (idempotent);
 * - every attempt is written to notification_attempts with its outcome;
 * - the notification becomes `failed` only after maxAttempts, before that it stays
 *   `pending` so the queue can retry it;
 * - the centreId comes from the job, never from a request.
 */
export async function processNotificationJob(job: NotificationJob): Promise<void> {
  const tenant = systemTenant(job.centreId);
  const notifications = new NotificationRepository(tenant);
  const attempts = new NotificationAttemptRepository(tenant);

  const notification = await notifications.findById(job.notificationId);
  if (!notification) {
    logger.warn('notification_missing', { notificationId: job.notificationId });
    return;
  }
  if (notification.status === 'sent') {
    return;
  }

  const attemptNumber = notification.attempts + 1;
  const provider = getProvider(notification.channel);
  const startedAt = new Date();

  await notifications.updateById(notification.id, { status: 'processing' });

  try {
    await provider.send({
      recipient: notification.recipient,
      subject: notification.subject,
      body: notification.body,
      payload: notification.payload,
      attempt: attemptNumber,
    });

    await attempts.create({
      notificationId: notification._id,
      attemptNumber,
      provider: provider.name,
      outcome: 'sent',
      startedAt,
      finishedAt: new Date(),
    });
    await notifications.updateById(notification.id, {
      status: 'sent',
      attempts: attemptNumber,
      sentAt: new Date(),
      lastError: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const exhausted = attemptNumber >= notification.maxAttempts;

    await attempts.create({
      notificationId: notification._id,
      attemptNumber,
      provider: provider.name,
      outcome: 'failed',
      error: message,
      startedAt,
      finishedAt: new Date(),
    });
    await notifications.updateById(notification.id, {
      status: exhausted ? 'failed' : 'pending',
      attempts: attemptNumber,
      lastError: message,
    });

    // Throwing lets the driver retry (BullMQ backoff, or the inline loop).
    throw error;
  }
}

export async function startNotificationWorker(): Promise<void> {
  const { getNotificationQueue } = await import('../infrastructure/queue/notification.queue');
  const queue = getNotificationQueue();
  await queue.start(processNotificationJob);
  logger.info('notification_worker_started', { driver: queue.driver });
}
