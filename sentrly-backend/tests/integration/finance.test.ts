import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { createCentre, createFee, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('Payments and balances', () => {
  let centreId: Types.ObjectId;
  let token: string;
  let studentId: Types.ObjectId;
  let feeId: Types.ObjectId;

  beforeEach(async () => {
    const centre = await createCentre('Finance Centre');
    centreId = centre._id;
    const accountant = await createUser(centreId, 'accountant');
    token = tokenFor(accountant);

    const { student } = await createStudent(centreId);
    studentId = student._id;
    // 600 EGP due, 100 EGP sibling discount -> 500 EGP net, all in piastres.
    feeId = (await createFee(centreId, studentId, { amountDue: 60000, discount: 10000 }))._id;
  });

  it('computes the remaining balance from the payments, not from a flag', async () => {
    await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ feeRecordId: feeId.toString(), amount: 20000, method: 'cash' });
    await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ feeRecordId: feeId.toString(), amount: 15000, method: 'cash' });

    const response = await request(app).get(`/api/v1/fees/${feeId}`).set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.netAmountDue).toBe(50000);
    expect(response.body.data.totalPaid).toBe(35000);
    expect(response.body.data.remaining).toBe(15000);
  });

  it('refuses a payment larger than the remaining balance', async () => {
    const response = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ feeRecordId: feeId.toString(), amount: 60000, method: 'cash' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('PAYMENT_EXCEEDS_REMAINING');
  });

  it('refuses a fee with a discount larger than the amount due', async () => {
    const response = await request(app)
      .post('/api/v1/fees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: studentId.toString(),
        period: '2027-01',
        amountDue: 10000,
        discount: 20000,
        dueDate: '2027-01-05T00:00:00.000Z',
      });

    expect(response.status).toBe(400);
  });

  it('has no endpoint that edits or deletes a payment', async () => {
    const created = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ feeRecordId: feeId.toString(), amount: 10000, method: 'cash' });
    const paymentId = created.body.data._id;

    const patch = await request(app)
      .patch(`/api/v1/payments/${paymentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 1 });
    const remove = await request(app)
      .delete(`/api/v1/payments/${paymentId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(patch.status).toBe(404);
    expect(remove.status).toBe(404);
  });
});
