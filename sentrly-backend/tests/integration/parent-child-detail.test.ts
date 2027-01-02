import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Attendance } from '../../src/modules/attendance/attendance.model';
import { Parent } from '../../src/modules/parents/parent.model';
import { Student } from '../../src/modules/students/student.model';
import {
  createCentre,
  createFee,
  createGroup,
  createPayment,
  createSession,
  createStudent,
  createUser,
  tokenFor,
} from '../helpers/factories';

const app = createApp();

describe('A parent reads their own child’s attendance and money', () => {
  let centreId: Types.ObjectId;
  let parentToken: string;
  let childId: Types.ObjectId;
  let strangerChildId: Types.ObjectId;
  let staffToken: string;

  beforeEach(async () => {
    const centre = await createCentre('Child Detail Centre');
    centreId = centre._id;

    const parentUser = await createUser(centreId, 'parent');
    parentToken = tokenFor(parentUser);
    const parent = await Parent.create({
      centreId,
      fullName: 'ولي الأمر',
      relation: 'father',
      userId: parentUser._id,
    });

    childId = (await createStudent(centreId, { fullName: 'ابني' })).student._id;
    strangerChildId = (await createStudent(centreId, { fullName: 'ابن حد تاني' })).student._id;
    await Student.updateOne({ _id: childId }, { $set: { parentId: parent._id } });

    staffToken = tokenFor(await createUser(centreId, 'centre_admin'));
  });

  async function markAttendance(status: 'present' | 'late' | 'absent', startsAt: Date) {
    const group = await createGroup(centreId);
    const session = await createSession(centreId, group._id, startsAt);
    const staff = await createUser(centreId, 'teacher');
    await Attendance.create({
      centreId,
      studentId: childId,
      sessionId: session._id,
      status,
      recordedAt: startsAt,
      source: 'online',
      idempotencyKey: `${session._id}-${childId}`,
      createdBy: staff._id,
    });
    return session;
  }

  it('shows the child’s attendance history with the session date, newest first', async () => {
    const older = await markAttendance('absent', new Date('2026-12-05T16:00:00Z'));
    const newer = await markAttendance('present', new Date('2026-12-12T16:00:00Z'));

    const response = await request(app)
      .get(`/api/v1/me/children/${childId}/attendance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.rows).toHaveLength(2);
    expect(response.body.data.rows[0].status).toBe('present');
    expect(new Date(response.body.data.rows[0].sessionStartsAt).toISOString()).toBe(newer.startsAt.toISOString());
    expect(new Date(response.body.data.rows[1].sessionStartsAt).toISOString()).toBe(older.startsAt.toISOString());
  });

  it('summarises the whole history, not only the page it returned', async () => {
    await markAttendance('present', new Date('2026-12-05T16:00:00Z'));
    await markAttendance('absent', new Date('2026-12-12T16:00:00Z'));
    await markAttendance('absent', new Date('2026-12-19T16:00:00Z'));

    const response = await request(app)
      .get(`/api/v1/me/children/${childId}/attendance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.body.data.summary).toEqual({ present: 1, late: 0, absent: 2, total: 3 });
  });

  it('never shows another guardian’s child attendance', async () => {
    await markAttendance('present', new Date('2026-12-05T16:00:00Z'));

    const response = await request(app)
      .get(`/api/v1/me/children/${strangerChildId}/attendance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.status).toBe(404);
  });

  it('adds up what the child owes and what was paid, in integer piastres', async () => {
    const firstFee = await createFee(centreId, childId, { amountDue: 60000, period: '2026-11' });
    const secondFee = await createFee(centreId, childId, { amountDue: 60000, discount: 10000, period: '2026-12' });
    const accountant = await createUser(centreId, 'accountant');
    await createPayment(centreId, childId, firstFee._id, accountant._id, 60000);
    await createPayment(centreId, childId, secondFee._id, accountant._id, 15000);

    const response = await request(app)
      .get(`/api/v1/me/children/${childId}/finance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.summary).toEqual({
      totalDue: 110000,
      totalPaid: 75000,
      remaining: 35000,
      inCredit: false,
    });
    expect(response.body.data.fees).toHaveLength(2);
    expect(response.body.data.payments).toHaveLength(2);
  });

  it('says the guardian is in credit instead of hiding a negative balance', async () => {
    const fee = await createFee(centreId, childId, { amountDue: 30000 });
    const accountant = await createUser(centreId, 'accountant');
    await createPayment(centreId, childId, fee._id, accountant._id, 50000);

    const response = await request(app)
      .get(`/api/v1/me/children/${childId}/finance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.body.data.summary.remaining).toBe(-20000);
    expect(response.body.data.summary.inCredit).toBe(true);
  });

  it('shows a child from another centre as not found', async () => {
    const other = await createCentre('Other Detail Centre');
    const stranger = (await createStudent(other._id)).student._id;

    const response = await request(app)
      .get(`/api/v1/me/children/${stranger}/finance`)
      .set('Authorization', `Bearer ${parentToken}`);

    expect(response.status).toBe(404);
  });

  it('keeps staff roles out of the parent routes', async () => {
    const attendance = await request(app)
      .get(`/api/v1/me/children/${childId}/attendance`)
      .set('Authorization', `Bearer ${staffToken}`);
    const finance = await request(app)
      .get(`/api/v1/me/children/${childId}/finance`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(attendance.status).toBe(403);
    expect(finance.status).toBe(403);
  });
});
