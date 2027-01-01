import { env } from '../../config/env';
import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { getNotificationQueue } from '../../infrastructure/queue/notification.queue';
import {
  NotificationAttemptRepository,
  NotificationConsentRepository,
  NotificationRepository,
} from './notification.repository';
import {
  CreateNotificationInput,
  GrantConsentInput,
  ListNotificationsQuery,
} from './notification.schemas';

function defaultEventKey(input: CreateNotificationInput): string {
  const scope = input.studentId ?? 'centre';
  return `${input.type}:${input.channel}:${scope}`;
}

/**
 * Creating a notification never sends anything. It writes the row, then hands a job
 * to the queue; the worker does the sending and records every attempt.
 *
 * The event key is unique per centre, so a retried request, a duplicate trigger or a
 * replayed webhook cannot produce a second message for the same event.
 */
export async function createNotification(
  tenant: TenantContext,
  input: CreateNotificationInput,
  createdBy: string,
) {
  const repository = new NotificationRepository(tenant);
  const consents = new NotificationConsentRepository(tenant);

  if (input.channel === 'sms' || input.channel === 'whatsapp') {
    if (!input.studentId) {
      throw AppError.badRequest('studentId is required for SMS and WhatsApp notifications');
    }
    const consent = await consents.findActive(input.studentId, input.channel);
    if (!consent) {
      throw AppError.conflict(
        'CONSENT_REQUIRED',
        `There is no recorded parent consent for ${input.channel} on this student`,
      );
    }
  }

  const eventKey = input.eventKey ?? defaultEventKey(input);
  const existing = await repository.findByEventKey(eventKey);
  if (existing) {
    return { notification: existing, created: false };
  }

  const created = await repository.create({
    type: input.type,
    channel: input.channel,
    studentId: input.studentId ?? null,
    recipient: input.recipient,
    subject: input.subject,
    body: input.body,
    payload: input.payload,
    eventKey,
    status: 'pending',
    attempts: 0,
    maxAttempts: env.QUEUE_MAX_ATTEMPTS,
    scheduledFor: input.scheduledFor ?? new Date(),
  });

  await getNotificationQueue().enqueue({ centreId: tenant.centreId, notificationId: created.id });

  // With the inline driver the job has already run, so read the final state back.
  const fresh = await repository.findById(created.id);
  return { notification: fresh ?? created, created: true };
}

export async function listNotifications(tenant: TenantContext, query: ListNotificationsQuery) {
  const repository = new NotificationRepository(tenant);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.channel) filter.channel = query.channel;
  if (query.type) filter.type = query.type;
  if (query.studentId) filter.studentId = query.studentId;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { createdAt: -1 } }),
    repository.count(filter),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getNotification(tenant: TenantContext, id: string) {
  const repository = new NotificationRepository(tenant);
  const notification = await repository.findByIdOrFail(id);
  const attempts = await new NotificationAttemptRepository(tenant).find({
    filter: { notificationId: notification._id },
    limit: 50,
    sort: { attemptNumber: 1 },
  });
  return { notification, attempts };
}

export async function retryNotification(tenant: TenantContext, id: string) {
  const repository = new NotificationRepository(tenant);
  const notification = await repository.findByIdOrFail(id);

  if (notification.status === 'sent') {
    throw AppError.conflict('ALREADY_SENT', 'This notification was already delivered');
  }

  // A manual retry gives the notification a fresh budget on top of the attempts
  // already spent, so the attempt counter stays cumulative and auditable.
  await repository.updateById(id, {
    status: 'pending',
    lastError: null,
    maxAttempts: notification.attempts + env.QUEUE_MAX_ATTEMPTS,
  });
  await getNotificationQueue().enqueue({ centreId: tenant.centreId, notificationId: id });

  const fresh = await repository.findById(id);
  return fresh ?? notification;
}

/**
 * Manual repair, limited to the caller's own centre. Same logic as the background
 * sweep, with the centre filter pinned so an owner can only fix his own rows.
 */
export async function repairCentreNotifications(tenant: TenantContext) {
  const { repairPendingNotifications } = await import('../../workers/notification-outbox');
  return repairPendingNotifications({
    centreId: tenant.centreId,
    staleAfterMs: env.OUTBOX_STALE_AFTER_MS,
    batchSize: env.OUTBOX_BATCH_SIZE,
  });
}

export async function notificationStats(tenant: TenantContext) {
  const repository = new NotificationRepository(tenant);
  const [byStatus, byChannel] = await Promise.all([
    repository.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    repository.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$channel', count: { $sum: 1 } } }]),
  ]);

  const toMap = (rows: Array<{ _id: string; count: number }>) =>
    rows.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row._id]: row.count }), {});

  return { byStatus: toMap(byStatus), byChannel: toMap(byChannel) };
}

export async function grantConsent(tenant: TenantContext, input: GrantConsentInput, grantedBy: string) {
  const repository = new NotificationConsentRepository(tenant);
  const existing = await repository.findOne({ studentId: input.studentId, channel: input.channel });

  if (existing) {
    return repository.updateById(existing.id, {
      grantedAt: new Date(),
      revokedAt: null,
      grantedBy,
      note: input.note,
    });
  }

  return repository.create({
    studentId: input.studentId,
    channel: input.channel,
    grantedAt: new Date(),
    revokedAt: null,
    grantedBy,
    note: input.note,
  });
}

/** The consent rows for one student, or for the whole centre, so the UI can show the real state. */
export async function listConsents(tenant: TenantContext, studentId?: string) {
  const repository = new NotificationConsentRepository(tenant);
  const filter: Record<string, unknown> = { revokedAt: null };
  if (studentId) {
    filter.studentId = studentId;
  }
  return repository.find({ filter, limit: 100, sort: { createdAt: -1 } });
}

export async function revokeConsent(tenant: TenantContext, studentId: string, channel: string) {
  const repository = new NotificationConsentRepository(tenant);
  const existing = await repository.findOne({ studentId, channel });
  if (!existing) {
    throw AppError.notFound('No consent record for this student and channel');
  }
  return repository.updateById(existing.id, { revokedAt: new Date() });
}
