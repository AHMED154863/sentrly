import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import { hashPassword } from '../../common/utils/password';
import { User } from './user.model';
import { createUserSchema } from './user.schemas';

export const userRouter = Router();

userRouter.get(
  '/',
  authorize('centre_owner', 'centre_admin'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const users = await User.find({ centreId: tenant.centreId })
      .select('name email role isActive lastLoginAt')
      .sort({ name: 1 })
      .exec();
    res.json({ data: users });
  }),
);

userRouter.post(
  '/',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: createUserSchema }),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const { name, email, password, role } = req.body;
    const user = await User.create({
      name,
      email,
      role,
      centreId: tenant.centreId,
      passwordHash: await hashPassword(password),
      isActive: true,
    });
    res.status(201).json({
      data: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  }),
);
