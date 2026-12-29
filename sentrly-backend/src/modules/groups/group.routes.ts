import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import {
  createGroupSchema,
  enrollSchema,
  idParamSchema,
  listGroupsQuerySchema,
  ListGroupsQuery,
  updateGroupSchema,
} from './group.schemas';
import {
  createGroup,
  enrollStudent,
  getGroup,
  listGroupEnrollments,
  listGroups,
  updateGroup,
} from './group.service';
import { createSessionSchema } from '../attendance/session.schemas';
import { createSession } from '../attendance/session.service';

export const groupRouter = Router();

groupRouter.get(
  '/',
  authorize('centre_owner', 'centre_admin', 'teacher', 'accountant'),
  validate({ query: listGroupsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listGroups(getTenant(req), req.query as unknown as ListGroupsQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

groupRouter.post(
  '/',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: createGroupSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createGroup(getTenant(req), req.body) });
  }),
);

groupRouter.get(
  '/:id',
  authorize('centre_owner', 'centre_admin', 'teacher', 'accountant'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getGroup(getTenant(req), req.params.id) });
  }),
);

groupRouter.patch(
  '/:id',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema, body: updateGroupSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await updateGroup(getTenant(req), req.params.id, req.body) });
  }),
);

groupRouter.get(
  '/:id/enrollments',
  authorize('centre_owner', 'centre_admin', 'teacher'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await listGroupEnrollments(getTenant(req), req.params.id) });
  }),
);

groupRouter.post(
  '/:id/enrollments',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema, body: enrollSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await enrollStudent(getTenant(req), req.params.id, req.body.studentId) });
  }),
);

groupRouter.post(
  '/:id/sessions',
  authorize('centre_owner', 'centre_admin', 'teacher'),
  validate({ params: idParamSchema, body: createSessionSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createSession(getTenant(req), req.params.id, req.body) });
  }),
);
