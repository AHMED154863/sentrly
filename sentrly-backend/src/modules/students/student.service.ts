import { AppError } from '../../common/errors/app-error';
import { getTeacherScope, teacherOwnsStudent } from '../../common/auth/teacher-scope';
import { TenantContext } from '../../common/tenant/tenant-context';
import { randomToken, sha256 } from '../../common/utils/crypto';
import { ParentRepository } from '../parents/parent.repository';
import { StudentRepository } from './student.repository';
import { CreateStudentInput, ListStudentsQuery, UpdateStudentInput } from './student.schemas';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createStudent(tenant: TenantContext, input: CreateStudentInput) {
  const repository = new StudentRepository(tenant);
  if (input.parentId) {
    // A guardian from another centre must look exactly like a guardian that does not exist.
    await new ParentRepository(tenant).findByIdOrFail(input.parentId);
  }
  // The QR card carries a random token, never the student's code or a phone number.
  const qrToken = randomToken(24);
  const student = await repository.create({
    ...input,
    status: 'active',
    qrTokenHash: sha256(qrToken),
  });
  return { student, qrToken };
}

export async function listStudents(tenant: TenantContext, query: ListStudentsQuery) {
  const repository = new StudentRepository(tenant);
  const filter: Record<string, unknown> = {};

  if (query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: pattern }, { studentCode: pattern }];
  }

  // A teacher only ever sees the students enrolled in the groups they teach.
  const scope = await getTeacherScope(tenant);
  if (scope) {
    filter._id = { $in: scope.studentIds };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { fullName: 1 } }),
    repository.count(filter),
  ]);

  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getStudent(tenant: TenantContext, id: string) {
  const repository = new StudentRepository(tenant);
  const student = await repository.findByIdOrFail(id);

  const scope = await getTeacherScope(tenant);
  if (scope && !teacherOwnsStudent(scope, student._id)) {
    // 404, not 403: a student outside the teacher's groups must look like a student
    // that does not exist, exactly the way another centre's student does.
    throw AppError.notFound();
  }
  return student;
}

export async function updateStudent(tenant: TenantContext, id: string, input: UpdateStudentInput) {
  const repository = new StudentRepository(tenant);
  if (input.parentId) {
    await new ParentRepository(tenant).findByIdOrFail(input.parentId);
  }
  const student = await repository.updateById(id, input);
  if (!student) {
    throw AppError.notFound();
  }
  return student;
}

/** Delete is a soft delete: the student is archived, the history stays. */
export async function archiveStudent(tenant: TenantContext, id: string) {
  const repository = new StudentRepository(tenant);
  const student = await repository.updateById(id, { status: 'archived' });
  if (!student) {
    throw AppError.notFound();
  }
  return student;
}
