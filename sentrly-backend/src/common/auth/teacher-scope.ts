import { Types } from 'mongoose';
import { TenantContext } from '../tenant/tenant-context';
import { EnrollmentRepository, GroupRepository } from '../../modules/groups/group.repository';
import { TeacherRepository } from '../../modules/teachers/teacher.repository';

export interface TeacherScope {
  teacherId: Types.ObjectId;
  groupIds: Types.ObjectId[];
  studentIds: Types.ObjectId[];
}

/**
 * What a teacher is allowed to see inside their own centre: the groups where
 * `group.teacherId` is their teacher record, and the students enrolled in those groups.
 *
 * Returns null for every other role, so callers keep the plain centre-wide behaviour.
 * A teacher user with no teacher record gets an empty scope, which means "nothing",
 * not "everything": the failure mode has to be closed, never open.
 */
export async function getTeacherScope(tenant: TenantContext): Promise<TeacherScope | null> {
  if (tenant.role !== 'teacher') {
    return null;
  }

  const teacher = await new TeacherRepository(tenant).findOne({ userId: tenant.userId });
  if (!teacher) {
    return { teacherId: new Types.ObjectId(), groupIds: [], studentIds: [] };
  }

  const groups = await new GroupRepository(tenant).find({
    filter: { teacherId: teacher._id },
    limit: 100,
    sort: { name: 1 },
  });
  const groupIds = groups.map((group) => group._id);

  if (groupIds.length === 0) {
    return { teacherId: teacher._id, groupIds: [], studentIds: [] };
  }

  const enrollments = await new EnrollmentRepository(tenant).find({
    filter: { groupId: { $in: groupIds }, status: 'active' },
    limit: 100,
  });
  const studentIds = enrollments.map((enrollment) => enrollment.studentId);

  return { teacherId: teacher._id, groupIds, studentIds };
}

export function teacherOwnsGroup(scope: TeacherScope, groupId: Types.ObjectId | string): boolean {
  const value = groupId.toString();
  return scope.groupIds.some((id) => id.toString() === value);
}

export function teacherOwnsStudent(scope: TeacherScope, studentId: Types.ObjectId | string): boolean {
  const value = studentId.toString();
  return scope.studentIds.some((id) => id.toString() === value);
}
