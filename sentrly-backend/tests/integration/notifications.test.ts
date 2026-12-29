import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Notification } from '../../src/modules/notifications/notification.model';
import { createCentre, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('Notifications, queue and consent', () => {
  let centreId: Types.ObjectId;
  let token: string;
  let studentId: Types.ObjectId;

  const create = (body: Record<string, unknown>) =>
    request(app)
      .post('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'payment_due', recipient: 'parent@example.test', body: 'الرسوم مستحقة', ...body });

  beforeEach(async () => {
    const centre = await createCentre('Notify Centre');
    centreId = centre._id;
    const admin = await createUser(centreId, 'centre_admin');
    token = tokenFor(admin);
    const { student } = await createStudent(centreId);
    studentId = student._id;
  });

  it('sends an email notification and records the attempt', async () => {
    const response = await create({ channel: 'email' });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('sent');
    expect(response.body.data.attempts).toBe(1);

    const detail = await request(app)
      .get(`/api/v1/notifications/${response.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(detail.body.data.attempts).toHaveLength(1);
    expect(detail.body.data.attempts[0].outcome).toBe('sent');
    expect(detail.body.data.attempts[0].provider).toBe('mock-email');
  });

  it('refuses an SMS without recorded parent consent', async () => {
    const response = await create({ channel: 'sms', studentId: studentId.toString() });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONSENT_REQUIRED');
  });

  it('sends an SMS once consent is granted, and refuses again after it is revoked', async () => {
    await request(app)
      .post('/api/v1/notifications/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: studentId.toString(), channel: 'sms' });

    const allowed = await create({ channel: 'sms', studentId: studentId.toString() });
    expect(allowed.status).toBe(201);
    expect(allowed.body.data.status).toBe('sent');

    await request(app)
      .delete(`/api/v1/notifications/consents/${studentId}/sms`)
      .set('Authorization', `Bearer ${token}`);

    const afterRevoke = await create({
      channel: 'sms',
      studentId: studentId.toString(),
      eventKey: 'second-sms-event',
    });
    expect(afterRevoke.status).toBe(409);
  });

  it('creates only one notification for the same event key', async () => {
    const first = await create({ channel: 'email', eventKey: 'fee:2026-12:student-1' });
    const second = await create({ channel: 'email', eventKey: 'fee:2026-12:student-1' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.meta.created).toBe(false);
    expect(await Notification.countDocuments({ centreId })).toBe(1);
  });

  it('retries a temporary provider failure and ends up sent', async () => {
    const response = await create({ channel: 'email', payload: { simulate: 'fail_twice' } });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('sent');
    expect(response.body.data.attempts).toBe(3);
  });

  it('gives up after the maximum attempts and allows a manual retry', async () => {
    const response = await create({ channel: 'email', payload: { simulate: 'always_fail' } });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('failed');
    expect(response.body.data.attempts).toBe(3);

    const detail = await request(app)
      .get(`/api/v1/notifications/${response.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.body.data.attempts).toHaveLength(3);
    expect(detail.body.data.attempts.every((a: { outcome: string }) => a.outcome === 'failed')).toBe(true);

    const retry = await request(app)
      .post(`/api/v1/notifications/${response.body.data._id}/retry`)
      .set('Authorization', `Bearer ${token}`);
    expect(retry.status).toBe(200);
    expect(retry.body.data.status).toBe('failed');
    // Three attempts were already spent, and a manual retry grants a fresh budget of three.
    expect(retry.body.data.attempts).toBe(6);
  });

  it('never re-sends a delivered notification', async () => {
    const response = await create({ channel: 'email' });
    const retry = await request(app)
      .post(`/api/v1/notifications/${response.body.data._id}/retry`)
      .set('Authorization', `Bearer ${token}`);

    expect(retry.status).toBe(409);
    expect(retry.body.error.code).toBe('ALREADY_SENT');
  });

  it('keeps the notification log per centre', async () => {
    await create({ channel: 'email' });

    const otherCentre = await createCentre('Other Centre');
    const otherAdmin = await createUser(otherCentre._id, 'centre_admin');
    const otherToken = tokenFor(otherAdmin);

    const list = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${otherToken}`);
    expect(list.body.meta.total).toBe(0);

    const stats = await request(app).get('/api/v1/notifications/stats').set('Authorization', `Bearer ${token}`);
    expect(stats.body.data.byStatus.sent).toBe(1);
  });

  it('an assistant cannot read the notification log', async () => {
    const assistant = await createUser(centreId, 'assistant');
    const response = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenFor(assistant)}`);
    expect(response.status).toBe(403);
  });
});
