import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { User } from '../../src/modules/users/user.model';
import { createCentre, createFee, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('Role based access control', () => {
  let centreId: Types.ObjectId;
  let feeId: Types.ObjectId;

  beforeEach(async () => {
    const centre = await createCentre('RBAC Centre');
    centreId = centre._id;
    const owner = await createUser(centreId, 'centre_owner');
    const { student } = await createStudent(centreId);
    feeId = (await createFee(centreId, student._id))._id;
    expect(owner).toBeDefined();
  });

  it('an assistant cannot record a payment', async () => {
    const assistant = await createUser(centreId, 'assistant');
    const response = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${tokenFor(assistant)}`)
      .send({ feeRecordId: feeId.toString(), amount: 5000, method: 'cash' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('an assistant can scan attendance', async () => {
    const assistant = await createUser(centreId, 'assistant');
    const response = await request(app)
      .post('/api/v1/attendance/scan')
      .set('Authorization', `Bearer ${tokenFor(assistant)}`)
      .send({ sessionId: new Types.ObjectId().toString(), qrToken: 'x'.repeat(20) });

    // 404 means the role passed and the session was simply not found.
    expect(response.status).toBe(404);
  });

  it('a teacher cannot create a student', async () => {
    const teacher = await createUser(centreId, 'teacher');
    const response = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${tokenFor(teacher)}`)
      .send({ studentCode: 'ST-9001', fullName: 'New Student' });

    expect(response.status).toBe(403);
  });

  it('an accountant can read fees but cannot create students', async () => {
    const accountant = await createUser(centreId, 'accountant');
    const read = await request(app).get('/api/v1/fees').set('Authorization', `Bearer ${tokenFor(accountant)}`);
    const create = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${tokenFor(accountant)}`)
      .send({ studentCode: 'ST-9002', fullName: 'New Student' });

    expect(read.status).toBe(200);
    expect(create.status).toBe(403);
  });

  it('a disabled account is refused even with a valid token', async () => {
    const admin = await createUser(centreId, 'centre_admin');
    const token = tokenFor(admin);
    await User.updateOne({ _id: admin._id }, { $set: { isActive: false } });

    const response = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  it('a super admin has no centre scope and is refused on centre endpoints', async () => {
    const superAdmin = await createUser(null, 'super_admin');
    const response = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${tokenFor(superAdmin)}`);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('TENANT_CONTEXT_REQUIRED');
  });
});
