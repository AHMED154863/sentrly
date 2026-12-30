import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Enrollment } from '../../src/modules/groups/enrollment.model';
import { Parent } from '../../src/modules/parents/parent.model';
import { Teacher } from '../../src/modules/teachers/teacher.model';
import { createCentre, createFee, createGroup, createSession, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('Teacher scope: only his own groups and their students', () => {
  let centreA: Types.ObjectId;
  let centreB: Types.ObjectId;
  let teacherToken: string;

  let groupOwn: Types.ObjectId;
  let groupOther: Types.ObjectId;
  let groupOtherCentre: Types.ObjectId;

  let studentOwn: Types.ObjectId;
  let studentOtherGroup: Types.ObjectId;
  let studentOtherCentre: Types.ObjectId;
  let qrOwn: string;

  let sessionOwn: Types.ObjectId;
  let sessionOther: Types.ObjectId;

  let parentOwn: Types.ObjectId;
  let parentOtherGroup: Types.ObjectId;

  beforeEach(async () => {
    const a = await createCentre('Teacher Centre');
    const b = await createCentre('Far Centre');
    centreA = a._id;
    centreB = b._id;

    const teacherUser = await createUser(centreA, 'teacher');
    teacherToken = tokenFor(teacherUser);
    const teacherRecord = await Teacher.create({
      centreId: centreA,
      name: 'أ. المعلم',
      subjectIds: [],
      userId: teacherUser._id,
      isActive: true,
    });

    groupOwn = (await createGroup(centreA, { name: 'Own Group', teacherId: teacherRecord._id }))._id;
    groupOther = (await createGroup(centreA, { name: 'Other Group' }))._id;
    groupOtherCentre = (await createGroup(centreB, { name: 'Far Group' }))._id;

    const own = await createStudent(centreA, { fullName: 'طالب مجموعتي' });
    studentOwn = own.student._id;
    qrOwn = own.qrToken;
    studentOtherGroup = (await createStudent(centreA, { fullName: 'طالب مجموعة تانية' })).student._id;
    studentOtherCentre = (await createStudent(centreB, { fullName: 'طالب مركز تاني' })).student._id;

    await Enrollment.create({ centreId: centreA, groupId: groupOwn, studentId: studentOwn, status: 'active' });
    await Enrollment.create({ centreId: centreA, groupId: groupOther, studentId: studentOtherGroup, status: 'active' });

    sessionOwn = (await createSession(centreA, groupOwn))._id;
    sessionOther = (await createSession(centreA, groupOther))._id;

    parentOwn = (await Parent.create({ centreId: centreA, fullName: 'ولي أمر مجموعتي', relation: 'father' }))._id;
    parentOtherGroup = (await Parent.create({ centreId: centreA, fullName: 'ولي أمر بره', relation: 'mother' }))._id;
  });

  describe('students', () => {
    it('reads a student enrolled in his own group', async () => {
      const response = await request(app).get(`/api/v1/students/${studentOwn}`).set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(200);
      expect(response.body.data.fullName).toBe('طالب مجموعتي');
    });

    it('gets 404 for a student in another group of the same centre', async () => {
      const response = await request(app)
        .get(`/api/v1/students/${studentOtherGroup}`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('gets 404 for a student in another centre', async () => {
      const response = await request(app)
        .get(`/api/v1/students/${studentOtherCentre}`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
    });

    it('lists only the students of his own groups', async () => {
      const response = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(200);
      expect(response.body.meta.total).toBe(1);
      expect(response.body.data[0]._id).toBe(studentOwn.toString());
    });

    it('cannot create a student', async () => {
      const response = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ studentCode: 'ST-TEACH-1', fullName: 'طالب جديد' });
      expect(response.status).toBe(403);
    });

    it('cannot edit a student, even one in his own group', async () => {
      const response = await request(app)
        .patch(`/api/v1/students/${studentOwn}`)
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ fullName: 'اسم متغير' });
      expect(response.status).toBe(403);
    });
  });

  describe('groups', () => {
    it('reads his own group', async () => {
      const response = await request(app).get(`/api/v1/groups/${groupOwn}`).set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(200);
    });

    it('gets 404 for another group in the same centre', async () => {
      const response = await request(app)
        .get(`/api/v1/groups/${groupOther}`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
    });

    it('gets 404 for a group in another centre', async () => {
      const response = await request(app)
        .get(`/api/v1/groups/${groupOtherCentre}`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
    });

    it('lists only his own groups', async () => {
      const response = await request(app).get('/api/v1/groups').set('Authorization', `Bearer ${teacherToken}`);
      expect(response.body.meta.total).toBe(1);
      expect(response.body.data[0]._id).toBe(groupOwn.toString());
    });
  });

  describe('attendance and money', () => {
    it('records attendance in a session of his own group', async () => {
      const response = await request(app)
        .post('/api/v1/attendance/scan')
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ sessionId: sessionOwn.toString(), qrToken: qrOwn });
      expect(response.status).toBe(201);
    });

    it('gets 404 for a session of another group in the same centre', async () => {
      const response = await request(app)
        .post('/api/v1/attendance/scan')
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ sessionId: sessionOther.toString(), qrToken: qrOwn });
      expect(response.status).toBe(404);
    });

    it('cannot close a session of another group', async () => {
      const response = await request(app)
        .post(`/api/v1/attendance/session/${sessionOther}/close`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
    });

    it('cannot schedule a session on another group', async () => {
      const response = await request(app)
        .post(`/api/v1/groups/${groupOther}/sessions`)
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3600000).toISOString() });
      expect(response.status).toBe(404);
    });

    it('cannot record a payment', async () => {
      const fee = await createFee(centreA, studentOwn);
      const response = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ feeRecordId: fee._id.toString(), amount: 5000, method: 'cash' });
      expect(response.status).toBe(403);
    });
  });

  describe('guardians', () => {
    it('reads the guardian of a student in his own group', async () => {
      const { Student } = await import('../../src/modules/students/student.model');
      await Student.updateOne({ _id: studentOwn }, { $set: { parentId: parentOwn } });

      const response = await request(app).get(`/api/v1/parents/${parentOwn}`).set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(200);
    });

    it('gets 404 for the guardian of a student outside his groups', async () => {
      const response = await request(app)
        .get(`/api/v1/parents/${parentOtherGroup}`)
        .set('Authorization', `Bearer ${teacherToken}`);
      expect(response.status).toBe(404);
    });
  });

  describe('a teacher account with no teacher record', () => {
    it('sees nothing rather than everything', async () => {
      const orphanUser = await createUser(centreA, 'teacher');
      const list = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${tokenFor(orphanUser)}`);
      expect(list.status).toBe(200);
      expect(list.body.meta.total).toBe(0);

      const single = await request(app)
        .get(`/api/v1/students/${studentOwn}`)
        .set('Authorization', `Bearer ${tokenFor(orphanUser)}`);
      expect(single.status).toBe(404);
    });
  });
});
