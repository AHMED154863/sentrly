import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { getAuth, getTenant } from '../../common/http/request-context';
import { AppError } from '../../common/errors/app-error';
import { ParentRepository } from '../parents/parent.repository';
import { StudentRepository } from '../students/student.repository';

export const childrenRouter = Router();

/**
 * A parent's own children, and nothing else.
 *
 * The list is resolved from the signed-in user to their parent record in their own
 * centre, then to the students whose parentId is that record. There is no id in the
 * request that could widen it, and a parent account with no parent record gets an
 * empty list rather than the centre's students.
 */
childrenRouter.get(
  '/children',
  authorize('parent'),
  asyncHandler(async (req, res) => {
    const tenant = getTenant(req);
    const parent = await new ParentRepository(tenant).findOne({ userId: getAuth(req).userId });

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
    const parent = await new ParentRepository(tenant).findOne({ userId: getAuth(req).userId });
    if (!parent) {
      throw AppError.notFound();
    }
    const student = await new StudentRepository(tenant).findById(req.params.id);
    if (!student || student.parentId?.toString() !== parent._id.toString()) {
      throw AppError.notFound();
    }
    res.json({
      data: {
        id: student._id,
        fullName: student.fullName,
        studentCode: student.studentCode,
        status: student.status,
      },
    });
  }),
);
