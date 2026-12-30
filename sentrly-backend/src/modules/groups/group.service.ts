import { AppError } from '../../common/errors/app-error';
import { getTeacherScope, teacherOwnsGroup } from '../../common/auth/teacher-scope';
import { TenantContext } from '../../common/tenant/tenant-context';
import { StudentRepository } from '../students/student.repository';
import { EnrollmentRepository, GroupRepository } from './group.repository';
import { CreateGroupInput, ListGroupsQuery, UpdateGroupInput } from './group.schemas';

export async function createGroup(tenant: TenantContext, input: CreateGroupInput) {
  return new GroupRepository(tenant).create(input);
}

export async function listGroups(tenant: TenantContext, query: ListGroupsQuery) {
  const repository = new GroupRepository(tenant);
  const filter: Record<string, unknown> = query.status === 'all' ? {} : { status: query.status };

  const scope = await getTeacherScope(tenant);
  if (scope) {
    filter.teacherId = scope.teacherId;
  }
  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { name: 1 } }),
    repository.count(filter),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getGroup(tenant: TenantContext, id: string) {
  const group = await new GroupRepository(tenant).findByIdOrFail(id);
  const scope = await getTeacherScope(tenant);
  if (scope && !teacherOwnsGroup(scope, group._id)) {
    throw AppError.notFound();
  }
  return group;
}

export async function updateGroup(tenant: TenantContext, id: string, input: UpdateGroupInput) {
  const group = await new GroupRepository(tenant).updateById(id, input);
  if (!group) {
    throw AppError.notFound();
  }
  return group;
}

export async function enrollStudent(tenant: TenantContext, groupId: string, studentId: string) {
  const groups = new GroupRepository(tenant);
  const enrollments = new EnrollmentRepository(tenant);
  const students = new StudentRepository(tenant);

  const group = await groups.findByIdOrFail(groupId);
  const student = await students.findById(studentId);
  if (!student) {
    throw AppError.notFound('Student not found');
  }

  const existing = await enrollments.findActive(groupId, studentId);
  if (existing) {
    throw AppError.conflict('ALREADY_ENROLLED', 'This student is already enrolled in the group');
  }

  const enrolled = await enrollments.countActive(groupId);
  if (enrolled >= group.capacity) {
    throw AppError.conflict('GROUP_FULL', 'The group has reached its capacity');
  }

  return enrollments.create({ groupId, studentId, status: 'active', enrolledAt: new Date() });
}

export async function listGroupEnrollments(tenant: TenantContext, groupId: string) {
  const group = await new GroupRepository(tenant).findByIdOrFail(groupId);
  const scope = await getTeacherScope(tenant);
  if (scope && !teacherOwnsGroup(scope, group._id)) {
    throw AppError.notFound();
  }
  const enrollments = new EnrollmentRepository(tenant);
  return enrollments.find({ filter: { groupId, status: 'active' }, limit: 100, sort: { createdAt: 1 } });
}
