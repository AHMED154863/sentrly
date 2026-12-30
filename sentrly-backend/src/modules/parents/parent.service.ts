import { AppError } from '../../common/errors/app-error';
import { getTeacherScope } from '../../common/auth/teacher-scope';
import { StudentRepository } from '../students/student.repository';
import { TenantContext } from '../../common/tenant/tenant-context';
import { ParentRepository } from './parent.repository';
import { CreateParentInput, ListParentsQuery, UpdateParentInput } from './parent.schemas';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createParent(tenant: TenantContext, input: CreateParentInput) {
  return new ParentRepository(tenant).create(input);
}

export async function listParents(tenant: TenantContext, query: ListParentsQuery) {
  const repository = new ParentRepository(tenant);
  const filter: Record<string, unknown> = {};
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: pattern }, { phone: pattern }, { email: pattern }];
  }
  // A teacher sees only the guardians of the students in their own groups.
  const scope = await getTeacherScope(tenant);
  if (scope) {
    const students = await new StudentRepository(tenant).find({
      filter: { _id: { $in: scope.studentIds } },
      limit: 100,
    });
    filter._id = { $in: students.map((student) => student.parentId).filter(Boolean) };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { fullName: 1 } }),
    repository.count(filter),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getParent(tenant: TenantContext, id: string) {
  const parent = await new ParentRepository(tenant).findByIdOrFail(id);

  const scope = await getTeacherScope(tenant);
  if (scope) {
    const students = await new StudentRepository(tenant).find({
      filter: { _id: { $in: scope.studentIds }, parentId: parent._id },
      limit: 1,
    });
    if (students.length === 0) {
      throw AppError.notFound();
    }
  }
  return parent;
}

export async function updateParent(tenant: TenantContext, id: string, input: UpdateParentInput) {
  const parent = await new ParentRepository(tenant).updateById(id, input);
  if (!parent) {
    throw AppError.notFound();
  }
  return parent;
}
