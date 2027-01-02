import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { getAuth, getTenant } from '../../common/http/request-context';
import { StudentRepository } from '../students/student.repository';
import { childAttendance, childFinance, childScope } from './children.service';

export const childrenRouter = Router();

/**
 * A parent's own children, and nothing else.
 *
 * Every route here is parent-only, takes no guardian id, and resolves the scope from
 * the verified token. A parent account with no guardian record gets an empty list
 * rather than the centre's students.
 */
childrenRouter.get(
  '/children',
  authorize('parent'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const { parent } = await childScope(tenant, getAuth(req).userId);
    if (!parent) {
      res.json({ data: [] });
      return;
    }

    const students = await new StudentRepository(tenant).find({
      filter: { parentId: parent._id, status: { $ne: 'archived' } },
      limit: 50,
      sort: { fullName: 1 },
    });

    res.json({
      data: students.map((student) => ({
        id: student._id,
        fullName: student.fullName,
        studentCode: student.studentCode,
        status: student.status,
      })),
    });
  }),
);

childrenRouter.get(
  '/children/:id',
  authorize('parent'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const { student } = await childScope(tenant, getAuth(req).userId, req.params.id);
    res.json({
      data: {
        id: student!._id,
        fullName: student!.fullName,
        studentCode: student!.studentCode,
        status: student!.status,
      },
    });
  }),
);

childrenRouter.get(
  '/children/:id/attendance',
  authorize('parent'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const { student } = await childScope(tenant, getAuth(req).userId, req.params.id);
    res.json({ data: await childAttendance(tenant, student!) });
  }),
);

childrenRouter.get(
  '/children/:id/finance',
  authorize('parent'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const { student } = await childScope(tenant, getAuth(req).userId, req.params.id);
    res.json({ data: await childFinance(tenant, student!) });
  }),
);
