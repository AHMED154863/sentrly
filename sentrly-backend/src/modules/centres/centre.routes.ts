import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import { AppError } from '../../common/errors/app-error';
import { Centre } from './centre.model';

export const centreRouter = Router();

const updateCentreSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
  isPublished: z.boolean().optional(),
});

centreRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const centre = await Centre.findById(getTenant(req).centreId).exec();
    if (!centre) {
      throw AppError.notFound('Centre not found');
    }
    res.json({ data: centre });
  }),
);

centreRouter.patch(
  '/me',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: updateCentreSchema }),
  asyncHandler(async (req, res) => {
    const centre = await Centre.findByIdAndUpdate(getTenant(req).centreId, req.body, {
      new: true,
      runValidators: true,
    }).exec();
    if (!centre) {
      throw AppError.notFound('Centre not found');
    }
    res.json({ data: centre });
  }),
);
