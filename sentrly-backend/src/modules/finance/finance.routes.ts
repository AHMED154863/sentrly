import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getAuth, getTenant } from '../../common/http/request-context';
import { createFeeSchema, createPaymentSchema, idParamSchema, listQuerySchema, ListQuery } from './finance.schemas';
import {
  createFee,
  createPayment,
  financeSummary,
  getFee,
  listFees,
  listPayments,
} from './finance.service';

export const financeRouter = Router();
const financeRoles = authorize('centre_owner', 'centre_admin', 'accountant');

financeRouter.get(
  '/fees',
  financeRoles,
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listFees(getTenant(req), req.query as unknown as ListQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

financeRouter.post(
  '/fees',
  financeRoles,
  validate({ body: createFeeSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createFee(getTenant(req), req.body) });
  }),
);

financeRouter.get(
  '/fees/:id',
  financeRoles,
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getFee(getTenant(req), req.params.id) });
  }),
);

financeRouter.post(
  '/payments',
  financeRoles,
  validate({ body: createPaymentSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createPayment(getTenant(req), req.body, getAuth(req).userId) });
  }),
);

financeRouter.get(
  '/payments',
  financeRoles,
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listPayments(getTenant(req), req.query as unknown as ListQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

financeRouter.get(
  '/finance/summary',
  financeRoles,
  asyncHandler(async (req, res) => {
    res.json({ data: await financeSummary(getTenant(req)) });
  }),
);
