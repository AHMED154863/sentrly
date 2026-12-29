import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { Centre } from '../../src/modules/centres/centre.model';
import { Group } from '../../src/modules/groups/group.model';
import { Subject } from '../../src/modules/subjects/subject.model';

const app = createApp();

describe('Public directory', () => {
  let nearCentreId: Types.ObjectId;
  let farCentreId: Types.ObjectId;
  let hiddenCentreId: Types.ObjectId;
  let subjectId: Types.ObjectId;

  beforeEach(async () => {
    // Cairo, about 2 km apart.
    const near = await Centre.create({
      name: 'مركز قريب',
      slug: 'near-centre',
      address: 'المهندسين',
      isPublished: true,
      location: { type: 'Point', coordinates: [31.2001, 30.0131] },
    });
    const far = await Centre.create({
      name: 'مركز بعيد',
      slug: 'far-centre',
      address: 'مدينة نصر',
      isPublished: true,
      location: { type: 'Point', coordinates: [31.3406, 30.0608] },
    });
    const hidden = await Centre.create({
      name: 'مركز غير منشور',
      slug: 'hidden-centre',
      isPublished: false,
      location: { type: 'Point', coordinates: [31.2001, 30.0131] },
    });
    nearCentreId = near._id;
    farCentreId = far._id;
    hiddenCentreId = hidden._id;

    subjectId = new Types.ObjectId();
    await Subject.create({ centreId: nearCentreId, name: 'رياضيات' });
    await Group.create({ centreId: nearCentreId, name: 'مجموعة', subjectId, capacity: 30, schedule: [] });
  });

  it('lists published centres only, without phone numbers', async () => {
    const response = await request(app).get('/api/v1/public/centres');

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(2);
    const slugs = response.body.data.map((centre: { slug: string }) => centre.slug);
    expect(slugs).not.toContain('hidden-centre');
    expect(response.body.data[0]).not.toHaveProperty('phone');
  });

  it('sorts by distance from a point and respects the radius', async () => {
    const response = await request(app).get('/api/v1/public/centres?lat=30.0131&lng=31.2001&radius=5000');

    expect(response.status).toBe(200);
    expect(response.body.data[0].slug).toBe('near-centre');
    expect(response.body.data[0].distanceMeters).toBeLessThan(1000);
    expect(response.body.data.map((centre: { slug: string }) => centre.slug)).not.toContain('far-centre');
  });

  it('filters by subject through the centre groups', async () => {
    const response = await request(app).get(`/api/v1/public/centres?subjectId=${subjectId}`);

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0].slug).toBe('near-centre');
  });

  it('does not expose an unpublished centre by id', async () => {
    const response = await request(app).get(`/api/v1/public/centres/${hiddenCentreId}`);
    expect(response.status).toBe(404);
  });

  it('serves a published centre by id without a token', async () => {
    const response = await request(app).get(`/api/v1/public/centres/${farCentreId}`);
    expect(response.status).toBe(200);
    expect(response.body.data.name).toBe('مركز بعيد');
  });
});
