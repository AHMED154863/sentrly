import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { getAuth } from '../../common/http/request-context';
import { AppError } from '../../common/errors/app-error';
import { User } from '../users/user.model';
import { loginSchema, logoutSchema, refreshSchema } from './auth.schemas';
import { login, logout, refresh, toPublicUser } from './auth.service';

export const authRouter = Router();

authRouter.post(
  '/login',
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await login(req.body) });
  }),
);

authRouter.post(
  '/refresh',
  validate({ body: refreshSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await refresh(req.body.refreshToken) });
  }),
);

authRouter.post(
  '/logout',
  validate({ body: logoutSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await logout(req.body.refreshToken) });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(getAuth(req).userId).exec();
    if (!user) {
      throw AppError.notFound('User not found');
    }
    res.json({ data: toPublicUser(user) });
  }),
);
