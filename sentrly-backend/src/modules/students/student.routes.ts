import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getTenant } from '../../common/http/request-context';
import {
  createStudentSchema,
  idParamSchema,
  listStudentsQuerySchema,
  ListStudentsQuery,
  updateStudentSchema,
} from './student.schemas';
import { archiveStudent, createStudent, getStudent, listStudents, updateStudent } from './student.service';

export const studentRouter = Router();

studentRouter.get(
  '/',
  authorize('centre_owner', 'centre_admin', 'teacher', 'accountant', 'assistant'),
  validate({ query: listStudentsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listStudents(getTenant(req), req.query as unknown as ListStudentsQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

studentRouter.post(
  '/',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: createStudentSchema }),
  asyncHandler(async (req, res) => {
    const { student, qrToken } = await createStudent(getTenant(req), req.body);
    // qrToken is returned exactly once, so the centre can print the student card.
    res.status(201).json({ data: { ...student.toObject(), qrToken } });
  }),
);

studentRouter.get(
  '/:id',
  authorize('centre_owner', 'centre_admin', 'teacher', 'accountant', 'assistant'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getStudent(getTenant(req), req.params.id) });
  }),
);

studentRouter.patch(
  '/:id',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema, body: updateStudentSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await updateStudent(getTenant(req), req.params.id, req.body) });
  }),
);

studentRouter.delete(
  '/:id',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await archiveStudent(getTenant(req), req.params.id) });
  }),
);
