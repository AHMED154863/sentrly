import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Enrollment } from '../../src/modules/groups/enrollment.model';
import { createCentre, createGroup, createSession, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('QR attendance', () => {
  let centreId: Types.ObjectId;
  let token: string;
  let groupId: Types.ObjectId;
  let sessionId: Types.ObjectId;
  let studentId: Types.ObjectId;
  let qrToken: string;

  beforeEach(async () => {
    const centre = await createCentre('Attendance Centre');
    centreId = centre._id;
    const user = await createUser(centreId, 'assistant');
    token = tokenFor(user);

    const group = await createGroup(centreId);
    groupId = group._id;
    sessionId = (await createSession(centreId, groupId, new Date(Date.now() - 5 * 60 * 1000), 10))._id;

    const created = await createStudent(centreId);
    studentId = created.student._id;
    qrToken = created.qrToken;
    await Enrollment.create({ centreId, groupId, studentId, status: 'active' });
  });

  it('records a present scan inside the grace period', async () => {
    const response = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessionId.toString(), qrToken });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('present');
  });

  it('marks a scan after the grace period as late', async () => {
    const response = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: sessionId.toString(),
        qrToken,
        scannedAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('late');
  });

  it('refuses a second scan for the same student and session', async () => {
    const first = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessionId.toString(), qrToken });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessionId.toString(), qrToken });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ATTENDANCE_DUPLICATE');
  });

  it('treats a repeated offline sync with the same idempotency key as a duplicate', async () => {
    const payload = {
      sessionId: sessionId.toString(),
      qrToken,
      source: 'offline_sync' as const,
      idempotencyKey: 'offline-scan-0001',
      scannedAt: new Date(Date.now() - 60 * 1000).toISOString(),
    };

    const first = await request(app).post('/api/v1/attendance/scan').set('Authorization', `Bearer ${token}`).send(payload);
    const retry = await request(app).post('/api/v1/attendance/scan').set('Authorization', `Bearer ${token}`).send(payload);

    expect(first.status).toBe(201);
    expect(retry.status).toBe(409);
  });

  it('refuses a student who is not enrolled in the group of the session', async () => {
    const outsider = await createStudent(centreId);
    const response = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessionId.toString(), qrToken: outsider.qrToken });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('STUDENT_NOT_ENROLLED');
  });

  it('refuses a card that does not exist in this centre', async () => {
    const response = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessionId.toString(), qrToken: 'f'.repeat(48) });

    expect(response.status).toBe(404);
  });
});
