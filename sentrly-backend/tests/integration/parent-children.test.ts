import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Parent } from '../../src/modules/parents/parent.model';
import { createCentre, createStudent, createUser, tokenFor } from '../helpers/factories';

const app = createApp();

describe('A parent sees their own children only', () => {
  let centreId: Types.ObjectId;
  let parentToken: string;
  let ownChildOne: Types.ObjectId;
  let ownChildTwo: Types.ObjectId;
  let otherChild: Types.ObjectId;

  beforeEach(async () => {
    const centre = await createCentre('Children Centre');
    centreId = centre._id;

    const parentUser = await createUser(centreId, 'parent');
    parentToken = tokenFor(parentUser);
    const parent = await Parent.create({
      centreId,
      fullName: 'ولي الأمر',
      relation: 'father',
      userId: parentUser._id,
    });

    ownChildOne = (await createStudent(centreId, { fullName: 'ابني الأول' })).student._id;
    ownChildTwo = (await createStudent(centreId, { fullName: 'ابني التاني' })).student._id;
    otherChild = (await createStudent(centreId, { fullName: 'ابن حد تاني' })).student._id;

    const { Student } = await import('../../src/modules/students/student.model');
    await Student.updateMany({ _id: { $in: [ownChildOne, ownChildTwo] } }, { $set: { parentId: parent._id } });
  });

  it('lists only the children linked to this parent', async () => {
    const response = await request(app).get('/api/v1/me/children').set('Authorization', `Bearer ${parentToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    const names = response.body.data.map((child: { fullName: string }) => child.fullName);
    expect(names).toContain('ابني الأول');
    expect(names).toContain('ابني التاني');
    expect(names).not.toContain('ابن حد تاني');
  });

  it('reads one of its own children', async () => {
    const response = await request(app)
      .get(`/api/v1/me/children/${ownChildOne}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.fullName).toBe('ابني الأول');
  });

  it('gets 404 for a child that belongs to another guardian', async () => {
    const response = await request(app)
      .get(`/api/v1/me/children/${otherChild}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(response.status).toBe(404);
  });

  it('cannot use the staff student list', async () => {
    const response = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${parentToken}`);
    expect(response.status).toBe(403);
  });

  it('sees an empty list when the account has no guardian record', async () => {
    const loose = await createUser(centreId, 'parent');
    const response = await request(app).get('/api/v1/me/children').set('Authorization', `Bearer ${tokenFor(loose)}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it('cannot see a child from another centre, even with the id', async () => {
    const other = await createCentre('Other Children Centre');
    const stranger = (await createStudent(other._id)).student._id;
    const response = await request(app)
      .get(`/api/v1/me/children/${stranger}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(response.status).toBe(404);
  });
});
