import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Enrollment } from '../../src/modules/groups/enrollment.model';
import { Student } from '../../src/modules/students/student.model';
import { Teacher } from '../../src/modules/teachers/teacher.model';
import { Parent } from '../../src/modules/parents/parent.model';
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

describe('Tenant isolation', () => {
  let centreA: Types.ObjectId;
  let centreB: Types.ObjectId;
  let userA: Types.ObjectId;
  let userB: Types.ObjectId;
  let tokenA: string;
  let tokenB: string;

  let studentA: Types.ObjectId;
  let qrA: string;
  let studentB: Types.ObjectId;
  let qrB: string;
  let groupA: Types.ObjectId;
  let groupB: Types.ObjectId;
  let sessionA: Types.ObjectId;
  let sessionB: Types.ObjectId;
  let feeA: Types.ObjectId;
  let feeB: Types.ObjectId;

  beforeEach(async () => {
    const centreADoc = await createCentre('Centre A');
    const centreBDoc = await createCentre('Centre B');
    centreA = centreADoc._id;
    centreB = centreBDoc._id;

    const userADoc = await createUser(centreA, 'centre_admin');
    const userBDoc = await createUser(centreB, 'centre_admin');
    userA = userADoc._id;
    userB = userBDoc._id;
    tokenA = tokenFor(userADoc);
    tokenB = tokenFor(userBDoc);

    const a = await createStudent(centreA, { studentCode: 'ST-1001', fullName: 'Student A' });
    const b = await createStudent(centreB, { studentCode: 'ST-1001', fullName: 'Student B' });
    studentA = a.student._id;
    qrA = a.qrToken;
    studentB = b.student._id;
    qrB = b.qrToken;

    groupA = (await createGroup(centreA, { name: 'Group A' }))._id;
    groupB = (await createGroup(centreB, { name: 'Group B' }))._id;

    sessionA = (await createSession(centreA, groupA))._id;
    sessionB = (await createSession(centreB, groupB))._id;

    await Enrollment.create({ centreId: centreA, groupId: groupA, studentId: studentA, status: 'active' });
    await Enrollment.create({ centreId: centreB, groupId: groupB, studentId: studentB, status: 'active' });

    feeA = (await createFee(centreA, studentA))._id;
    feeB = (await createFee(centreB, studentB))._id;

    await createPayment(centreA, studentA, feeA, userADoc._id as Types.ObjectId, 20000);
  });

  describe('students', () => {
    it('must not read another centre student', async () => {
      const response = await request(app).get(`/api/v1/students/${studentB}`).set('Authorization', `Bearer ${tokenA}`);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('must not update another centre student', async () => {
      const response = await request(app)
        .patch(`/api/v1/students/${studentB}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ fullName: 'Hacked' });

      expect(response.status).toBe(404);

      const untouched = await Student.findById(studentB);
      expect(untouched?.fullName).toBe('Student B');
    });

    it('must not delete (archive) another centre student', async () => {
      const response = await request(app).delete(`/api/v1/students/${studentB}`).set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(404);

      const untouched = await Student.findById(studentB);
      expect(untouched?.status).toBe('active');
    });

    it('lists only its own students, even though both centres use the same student code', async () => {
      const response = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(200);
      expect(response.body.meta.total).toBe(1);
      expect(response.body.data[0]._id).toBe(studentA.toString());
    });

    it('ignores a centreId sent in the request body and uses the authenticated centre', async () => {
      const response = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ studentCode: 'ST-2002', fullName: 'Sneaky Student', centreId: centreB.toString() });

      expect(response.status).toBe(201);
      const created = await Student.findOne({ studentCode: 'ST-2002' });
      expect(created?.centreId.toString()).toBe(centreA.toString());
    });

    it('rejects a student code that already exists inside the same centre', async () => {
      const response = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ studentCode: 'ST-1001', fullName: 'Duplicate Code' });

      expect(response.status).toBe(409);
    });

    it('rejects a request with no access token', async () => {
      const response = await request(app).get('/api/v1/students');
      expect(response.status).toBe(401);
    });
  });

  describe('groups', () => {
    it('must not read another centre group', async () => {
      const response = await request(app).get(`/api/v1/groups/${groupB}`).set('Authorization', `Bearer ${tokenA}`);
      expect(response.status).toBe(404);
    });

    it('must not update another centre group', async () => {
      const response = await request(app)
        .patch(`/api/v1/groups/${groupB}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Hijacked Group' });

      expect(response.status).toBe(404);
    });

    it('must not enroll another centre student into its own group', async () => {
      const response = await request(app)
        .post(`/api/v1/groups/${groupA}/enrollments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ studentId: studentB.toString() });

      expect(response.status).toBe(404);
    });

    it('must not create a session on another centre group', async () => {
      const response = await request(app)
        .post(`/api/v1/groups/${groupB}/sessions`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3600000).toISOString() });

      expect(response.status).toBe(404);
    });
  });

  describe('attendance', () => {
    it('must not scan into another centre session', async () => {
      const response = await request(app)
        .post('/api/v1/attendance/scan')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ sessionId: sessionB.toString(), qrToken: qrA });

      expect(response.status).toBe(404);
    });

    it('must not use another centre student card', async () => {
      const response = await request(app)
        .post('/api/v1/attendance/scan')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ sessionId: sessionA.toString(), qrToken: qrB });

      expect(response.status).toBe(404);
    });

    it('must not read attendance of another centre session', async () => {
      const response = await request(app)
        .get(`/api/v1/attendance/session/${sessionB}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(404);
    });

    it('must not read the attendance history of another centre student', async () => {
      const response = await request(app)
        .get(`/api/v1/attendance/student/${studentB}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(response.status).toBe(404);
    });
  });

  describe('teachers', () => {
    it('must not read another centre teacher', async () => {
      const teacherB = await Teacher.create({ centreId: centreB, name: 'Teacher B', subjectIds: [] });
      const response = await request(app)
        .get(`/api/v1/teachers/${teacherB._id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(response.status).toBe(404);
    });

    it('lists only its own teachers', async () => {
      await Teacher.create({ centreId: centreA, name: 'Teacher A', subjectIds: [] });
      await Teacher.create({ centreId: centreB, name: 'Teacher B', subjectIds: [] });

      const response = await request(app).get('/api/v1/teachers').set('Authorization', `Bearer ${tokenA}`);
      expect(response.body.meta.total).toBe(1);
      expect(response.body.data[0].name).toBe('Teacher A');
    });
  });

  describe('parents', () => {
    it('must not read another centre parent', async () => {
      const parentB = await Parent.create({ centreId: centreB, fullName: 'Parent B', relation: 'father' });
      const response = await request(app)
        .get(`/api/v1/parents/${parentB._id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(response.status).toBe(404);
    });

    it('must not update another centre parent', async () => {
      const parentB = await Parent.create({ centreId: centreB, fullName: 'Parent B', relation: 'mother' });
      const response = await request(app)
        .patch(`/api/v1/parents/${parentB._id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ fullName: 'Hijacked Parent' });

      expect(response.status).toBe(404);
      const untouched = await Parent.findById(parentB._id);
      expect(untouched?.fullName).toBe('Parent B');
    });

    it('lists only its own parents', async () => {
      await Parent.create({ centreId: centreA, fullName: 'Parent A', relation: 'father' });
      await Parent.create({ centreId: centreB, fullName: 'Parent B', relation: 'father' });

      const response = await request(app).get('/api/v1/parents').set('Authorization', `Bearer ${tokenA}`);
      expect(response.body.meta.total).toBe(1);
      expect(response.body.data[0].fullName).toBe('Parent A');
    });
  });

  describe('finance', () => {
    it('must not read another centre fee record', async () => {
      const response = await request(app).get(`/api/v1/fees/${feeB}`).set('Authorization', `Bearer ${tokenA}`);
      expect(response.status).toBe(404);
    });

    it('must not record a payment against another centre fee record', async () => {
      const response = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ feeRecordId: feeB.toString(), amount: 5000, method: 'cash' });

      expect(response.status).toBe(404);
    });

    it('lists only its own payments and totals only its own money', async () => {
      const list = await request(app).get('/api/v1/payments').set('Authorization', `Bearer ${tokenA}`);
      expect(list.status).toBe(200);
      expect(list.body.meta.total).toBe(1);

      const summaryA = await request(app).get('/api/v1/finance/summary').set('Authorization', `Bearer ${tokenA}`);
      const summaryB = await request(app).get('/api/v1/finance/summary').set('Authorization', `Bearer ${tokenB}`);

      expect(summaryA.body.data.totalCollected).toBe(20000);
      expect(summaryB.body.data.totalCollected).toBe(0);
    });
  });
});
