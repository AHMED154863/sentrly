import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TeacherRepository } from './teacher.repository';
import { CreateTeacherInput, ListTeachersQuery, UpdateTeacherInput } from './teacher.schemas';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createTeacher(tenant: TenantContext, input: CreateTeacherInput) {
  return new TeacherRepository(tenant).create({ ...input, isActive: true });
}

export async function listTeachers(tenant: TenantContext, query: ListTeachersQuery) {
  const repository = new TeacherRepository(tenant);
  const filter: Record<string, unknown> = {};
  if (query.search) {
    filter.name = new RegExp(escapeRegex(query.search), 'i');
  }
  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { name: 1 } }),
    repository.count(filter),
  ]);
  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getTeacher(tenant: TenantContext, id: string) {
  return new TeacherRepository(tenant).findByIdOrFail(id);
}

export async function updateTeacher(tenant: TenantContext, id: string, input: UpdateTeacherInput) {
  const teacher = await new TeacherRepository(tenant).updateById(id, input);
  if (!teacher) {
    throw AppError.notFound();
  }
  return teacher;
}
