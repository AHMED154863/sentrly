import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import {
  createParentSchema,
  idParamSchema,
  listParentsQuerySchema,
  ListParentsQuery,
  updateParentSchema,
} from './parent.schemas';
import { createParent, getParent, listParents, updateParent } from './parent.service';

export const parentRouter = Router();

parentRouter.get(
  '/',
  authorize('centre_owner', 'centre_admin', 'accountant', 'teacher'),
  validate({ query: listParentsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listParents(getTenant(req), req.query as unknown as ListParentsQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

parentRouter.post(
  '/',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: createParentSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createParent(getTenant(req), req.body) });
  }),
);

parentRouter.get(
  '/:id',
  authorize('centre_owner', 'centre_admin', 'accountant', 'teacher'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getParent(getTenant(req), req.params.id) });
  }),
);

parentRouter.patch(
  '/:id',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema, body: updateParentSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await updateParent(getTenant(req), req.params.id, req.body) });
  }),
);
