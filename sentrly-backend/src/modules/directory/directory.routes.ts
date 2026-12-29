import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../common/utils/async-handler';
import { validate } from '../../common/middleware/validate';
import { AppError } from '../../common/errors/app-error';
import { getPublicCentre, searchCentres } from './directory.service';

export const directoryRouter = Router();

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

const searchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  subjectId: objectId.optional(),
  gradeId: objectId.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radius: z.coerce.number().int().min(100).max(50000).default(5000),
});

directoryRouter.get(
  '/centres',
  validate({ query: searchSchema }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      page: number;
      limit: number;
      subjectId?: string;
      gradeId?: string;
      lat?: number;
      lng?: number;
      radius: number;
    };
    const result = await searchCentres({
      page: query.page,
      limit: query.limit,
      subjectId: query.subjectId,
      gradeId: query.gradeId,
      lat: query.lat,
      lng: query.lng,
      radiusMeters: query.radius,
    });
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

directoryRouter.get(
  '/centres/:id',
  asyncHandler(async (req, res) => {
    const centre = await getPublicCentre(req.params.id);
    if (!centre) {
      throw AppError.notFound('Centre not found');
    }
    res.json({ data: centre });
  }),
);
