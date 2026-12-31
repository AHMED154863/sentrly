import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Notification } from '../../src/modules/notifications/notification.model';
import { NotificationAttempt } from '../../src/modules/notifications/notification-attempt.model';
import { repairPendingNotifications } from '../../src/workers/notification-outbox';
import { createCentre, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

/** A row written as if the process died before it reached the queue. */
async function strandedNotification(centreId: Types.ObjectId, overrides: Record<string, unknown> = {}) {
  const notification = await Notification.create({
    centreId,
    eventKey: `stranded-${Date.now()}-${Math.random()}`,
    type: 'payment_due',
    channel: 'email',
    status: 'pending',
    recipient: 'guardian@example.test',
    body: 'الرسوم مستحقة',
    attempts: 0,
    maxAttempts: 3,
    scheduledFor: new Date(),
    ...overrides,
  });
  // Age it past the stale window without touching createdAt semantics.
  await Notification.updateOne(
    { _id: notification._id },
    { $set: { updatedAt: new Date(Date.now() - 10 * 60 * 1000) } },
    { timestamps: false },
  );
  return notification;
}

describe('Notification outbox repair', () => {
  let centreId: Types.ObjectId;

  beforeEach(async () => {
    const centre = await createCentre('Outbox Centre');
    centreId = centre._id;
  });

  it('re-queues a pending notification that never reached the queue and delivers it', async () => {
    const stranded = await strandedNotification(centreId);

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.requeued).toBe(1);
    const after = await Notification.findById(stranded._id);
    expect(after?.status).toBe('sent');
    expect(await NotificationAttempt.countDocuments({ notificationId: stranded._id })).toBe(1);
  });

  it('never sends a notification that was already delivered', async () => {
    const delivered = await strandedNotification(centreId, { status: 'sent', attempts: 1, sentAt: new Date() });

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.requeued).toBe(0);
    expect(await NotificationAttempt.countDocuments({ notificationId: delivered._id })).toBe(0);
  });

  it('is idempotent: running the repair twice delivers once', async () => {
    const stranded = await strandedNotification(centreId);

    await repairPendingNotifications({ staleAfterMs: 60_000 });
    await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(await NotificationAttempt.countDocuments({ notificationId: stranded._id })).toBe(1);
    const after = await Notification.findById(stranded._id);
    expect(after?.attempts).toBe(1);
  });

  it('marks a row that used all its attempts as failed instead of retrying it forever', async () => {
    const exhausted = await strandedNotification(centreId, { attempts: 3, maxAttempts: 3 });

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.exhausted).toBe(1);
    const after = await Notification.findById(exhausted._id);
    expect(after?.status).toBe('failed');
    expect(after?.lastError).toBe('outbox_attempts_exhausted');
    expect(await NotificationAttempt.countDocuments({ notificationId: exhausted._id })).toBe(0);
  });

  it('picks up a row left in processing by a crashed worker', async () => {
    const orphan = await strandedNotification(centreId, { status: 'processing', attempts: 1 });

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.requeued).toBe(1);
    const after = await Notification.findById(orphan._id);
    expect(after?.status).toBe('sent');
    expect(after?.attempts).toBe(2);
  });

  it('leaves a fresh row alone, so a slow send is not duplicated', async () => {
    const fresh = await Notification.create({
      centreId,
      eventKey: `fresh-${Date.now()}`,
      type: 'payment_due',
      channel: 'email',
      status: 'pending',
      recipient: 'guardian@example.test',
      body: 'الرسوم مستحقة',
      attempts: 0,
      maxAttempts: 3,
    });

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.requeued).toBe(0);
    const after = await Notification.findById(fresh._id);
    expect(after?.status).toBe('pending');
  });

  it('respects the batch size and leaves the rest for the next run', async () => {
    for (let index = 0; index < 5; index += 1) {
      await strandedNotification(centreId);
    }

    const first = await repairPendingNotifications({ staleAfterMs: 60_000, batchSize: 2 });
    expect(first.scanned).toBe(2);
    expect(first.requeued).toBe(2);

    const second = await repairPendingNotifications({ staleAfterMs: 60_000, batchSize: 10 });
    expect(second.scanned).toBe(3);
    expect(second.requeued).toBe(3);
  });

  it('repairs across centres without moving a row between them', async () => {
    const other = await createCentre('Second Outbox Centre');
    const mine = await strandedNotification(centreId);
    const theirs = await strandedNotification(other._id);

    const result = await repairPendingNotifications({ staleAfterMs: 60_000 });

    expect(result.requeued).toBe(2);
    const mineAttempts = await NotificationAttempt.find({ notificationId: mine._id });
    const theirAttempts = await NotificationAttempt.find({ notificationId: theirs._id });
    expect(mineAttempts).toHaveLength(1);
    expect(theirAttempts).toHaveLength(1);
    expect(mineAttempts[0].centreId.toString()).toBe(centreId.toString());
    expect(theirAttempts[0].centreId.toString()).toBe(other._id.toString());
  });

  it('exposes a manual repair for the caller’s own centre only', async () => {
    const other = await createCentre('Other Centre For Manual');
    await strandedNotification(centreId);
    const theirs = await strandedNotification(other._id);

    const admin = await createUser(centreId, 'centre_admin');
    const response = await request(app)
      .post('/api/v1/notifications/outbox/repair')
      .set('Authorization', `Bearer ${tokenFor(admin)}`);

    expect(response.status).toBe(200);
    expect(response.body.data.requeued).toBe(1);
    const theirsAfter = await Notification.findById(theirs._id);
    expect(theirsAfter?.status).toBe('pending');
  });

  it('refuses the manual repair to a role that cannot manage notifications', async () => {
    const assistant = await createUser(centreId, 'assistant');
    const response = await request(app)
      .post('/api/v1/notifications/outbox/repair')
      .set('Authorization', `Bearer ${tokenFor(assistant)}`);
    expect(response.status).toBe(403);
  });
});
