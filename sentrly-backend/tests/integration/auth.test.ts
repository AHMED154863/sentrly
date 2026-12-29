import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../src/app';
import { createCentre, createUser } from '../helpers/factories';

const app = createApp();
const PASSWORD = 'Passw0rd!123';

describe('Authentication', () => {
  let centreId: Types.ObjectId;
  let email: string;

  beforeEach(async () => {
    const centre = await createCentre('Auth Centre');
    centreId = centre._id;
    email = 'admin@auth.test';
    await createUser(centreId, 'centre_admin', email);
  });

  it('signs in with a valid email and password', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.refreshToken).toEqual(expect.any(String));
    expect(response.body.data.user.centreId).toBe(centreId.toString());
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('refuses a wrong password with the same message as an unknown email', async () => {
    const wrongPassword = await request(app).post('/api/v1/auth/login').send({ email, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@auth.test', password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('returns the current user for /auth/me', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe(email);
  });

  it('rotates the refresh token and refuses to reuse the old one', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const firstRefresh = login.body.data.refreshToken as string;

    const rotated = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: firstRefresh });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.refreshToken).not.toBe(firstRefresh);

    const replay = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: firstRefresh });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Reuse revokes the whole family, so the token issued a moment ago is dead too.
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotated.body.data.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  it('revokes the session on logout', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const refreshToken = login.body.data.refreshToken as string;

    const logout = await request(app).post('/api/v1/auth/logout').send({ refreshToken });
    expect(logout.status).toBe(200);

    const afterLogout = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  it('refuses a refresh token that was not issued by this API', async () => {
    const response = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: 'not-a-real-token-value' });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });
});
