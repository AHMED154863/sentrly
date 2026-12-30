import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getAuth, getTenant } from '../../common/http/request-context';
import { idParamSchema, scanSchema } from './attendance.schemas';
import { closeSession, listSessionAttendance, listStudentAttendance, scan } from './attendance.service';

export const attendanceRouter = Router();

attendanceRouter.post(
  '/scan',
  authorize('centre_owner', 'centre_admin', 'assistant', 'teacher'),
  validate({ body: scanSchema }),
  asyncHandler(async (req, res) => {
    const record = await scan(getTenant(req), req.body, getAuth(req).userId);
    res.status(201).json({ data: record });
  }),
);

attendanceRouter.get(
  '/session/:id',
  authorize('centre_owner', 'centre_admin', 'assistant', 'teacher'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await listSessionAttendance(getTenant(req), req.params.id) });
  }),
);

attendanceRouter.post(
  '/session/:id/close',
  authorize('centre_owner', 'centre_admin', 'teacher'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await closeSession(getTenant(req), req.params.id, getAuth(req).userId) });
  }),
);

attendanceRouter.get(
  '/student/:id',
  authorize('centre_owner', 'centre_admin', 'assistant', 'teacher'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await listStudentAttendance(getTenant(req), req.params.id) });
  }),
);
