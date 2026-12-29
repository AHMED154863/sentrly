import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import {
  createTeacherSchema,
  idParamSchema,
  listTeachersQuerySchema,
  ListTeachersQuery,
  updateTeacherSchema,
} from './teacher.schemas';
import { createTeacher, getTeacher, listTeachers, updateTeacher } from './teacher.service';

export const teacherRouter = Router();

teacherRouter.get(
  '/',
  authorize('centre_owner', 'centre_admin', 'accountant'),
  validate({ query: listTeachersQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listTeachers(getTenant(req), req.query as unknown as ListTeachersQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

teacherRouter.post(
  '/',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: createTeacherSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await createTeacher(getTenant(req), req.body) });
  }),
);

teacherRouter.get(
  '/:id',
  authorize('centre_owner', 'centre_admin', 'accountant'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getTeacher(getTenant(req), req.params.id) });
  }),
);

teacherRouter.patch(
  '/:id',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema, body: updateTeacherSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await updateTeacher(getTenant(req), req.params.id, req.body) });
  }),
);
