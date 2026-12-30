import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Enrollment } from '../../src/modules/groups/enrollment.model';
import { Parent } from '../../src/modules/parents/parent.model';
import { Notification } from '../../src/modules/notifications/notification.model';
import { Student } from '../../src/modules/students/student.model';
import { createCentre, createFee, createGroup, createSession, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('Parents and automatic notifications', () => {
  let centreId: Types.ObjectId;
  let token: string;
  let userId: Types.ObjectId;

  const createParent = (body: Record<string, unknown>) =>
    request(app)
      .post('/api/v1/parents')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'ولي أمر', relation: 'father', ...body });

  beforeEach(async () => {
    const centre = await createCentre('Parents Centre');
    centreId = centre._id;
    const admin = await createUser(centreId, 'centre_admin');
    userId = admin._id;
    token = tokenFor(admin);
  });

  it('creates a guardian and links a student to them', async () => {
    const parent = await createParent({ fullName: 'أحمد الأب', phone: '01000000001', email: 'parent@example.test' });
    expect(parent.status).toBe(201);

    const student = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentCode: 'ST-7001', fullName: 'طالب مربوط', parentId: parent.body.data._id });

    expect(student.status).toBe(201);
    expect(student.body.data.parentId).toBe(parent.body.data._id);

    const read = await request(app)
      .get(`/api/v1/parents/${parent.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(read.body.data.fullName).toBe('أحمد الأب');
  });

  it('refuses a duplicate phone number inside the same centre', async () => {
    await createParent({ phone: '01000000009' });
    const duplicate = await createParent({ fullName: 'ولي أمر تاني', phone: '01000000009' });
    expect(duplicate.status).toBe(409);
  });

  it('does not link a student to a guardian from another centre', async () => {
    const otherCentre = await createCentre('Other Parents Centre');
    const otherParent = await Parent.create({ centreId: otherCentre._id, fullName: 'ولي أمر بره', relation: 'mother' });

    const response = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentCode: 'ST-7002', fullName: 'طالب', parentId: otherParent._id.toString() });

    expect(response.status).toBe(404);
    expect(await Student.countDocuments({ studentCode: 'ST-7002' })).toBe(0);
  });

  it('closes a session, marks the missing students absent and notifies their guardians', async () => {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id);

    const present = await createStudent(centreId);
    const absentOne = await createStudent(centreId);
    const absentTwo = await createStudent(centreId);

    for (const student of [present.student, absentOne.student, absentTwo.student]) {
      await Enrollment.create({ centreId, groupId: group._id, studentId: student._id, status: 'active' });
    }

    const parent = await createParent({ fullName: 'ولي أمر ١', email: 'guardian1@example.test' });
    await createParent({ fullName: 'ولي أمر ٢', email: 'guardian2@example.test' });

    await request(app)
      .patch(`/api/v1/students/${absentOne.student._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ parentId: parent.body.data._id });

    await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: session._id.toString(), qrToken: present.qrToken });

    const closed = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${token}`);

    expect(closed.status).toBe(200);
    expect(closed.body.data.markedAbsent).toBe(2);
    expect(closed.body.data.notificationsQueued).toBe(1);

    const notifications = await Notification.find({ centreId, type: 'absence' });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].recipient).toBe('guardian1@example.test');
    expect(notifications[0].status).toBe('sent');
  });

  it('closing the same session twice adds no second absence and no second notification', async () => {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id);
    const student = await createStudent(centreId);
    await Enrollment.create({ centreId, groupId: group._id, studentId: student.student._id, status: 'active' });
    const parent = await createParent({ email: 'twice@example.test' });
    await request(app)
      .patch(`/api/v1/students/${student.student._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ parentId: parent.body.data._id });

    const first = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${token}`);
    const second = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${token}`);

    expect(first.body.data.markedAbsent).toBe(1);
    expect(second.body.data.markedAbsent).toBe(0);
    expect(await Notification.countDocuments({ centreId, type: 'absence' })).toBe(1);
  });

  it('records the absence even when the guardian has no email', async () => {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id);
    const student = await createStudent(centreId);
    await Enrollment.create({ centreId, groupId: group._id, studentId: student.student._id, status: 'active' });
    const parent = await createParent({ phone: '01111111111' });
    await request(app)
      .patch(`/api/v1/students/${student.student._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ parentId: parent.body.data._id });

    const closed = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${token}`);

    expect(closed.status).toBe(200);
    expect(closed.body.data.markedAbsent).toBe(1);
    expect(closed.body.data.notificationsQueued).toBe(0);
    expect(await Notification.countDocuments({ centreId, type: 'absence' })).toBe(0);
  });

  it('sends a payment confirmation once, without failing the payment', async () => {
    const { student } = await createStudent(centreId);
    const parent = await createParent({ email: 'payer@example.test' });
    await request(app)
      .patch(`/api/v1/students/${student._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ parentId: parent.body.data._id });

    const fee = await createFee(centreId, student._id, { amountDue: 50000 });
    const payment = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ feeRecordId: fee._id.toString(), amount: 20000, method: 'cash' });

    expect(payment.status).toBe(201);

    const notifications = await Notification.find({ centreId, type: 'payment_received' });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].recipient).toBe('payer@example.test');
    expect(notifications[0].eventKey).toBe(`payment_received:${payment.body.data._id}`);
    expect(userId).toBeDefined();
  });

  it('refuses to close a cancelled session', async () => {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id);
    // There is no route to cancel a session yet, so set it the way the model allows.
    const { Session } = await import('../../src/modules/attendance/session.model');
    await Session.updateOne({ _id: session._id }, { $set: { status: 'cancelled' } });

    const response = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SESSION_CANCELLED');
  });

  it('an assistant cannot close a session', async () => {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id);
    const assistant = await createUser(centreId, 'assistant');

    const response = await request(app)
      .post(`/api/v1/attendance/session/${session._id}/close`)
      .set('Authorization', `Bearer ${tokenFor(assistant)}`);

    expect(response.status).toBe(403);
  });
});
