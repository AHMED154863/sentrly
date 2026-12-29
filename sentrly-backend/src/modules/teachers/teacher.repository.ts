import { ITeacher, Teacher } from './teacher.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class TeacherRepository extends TenantRepository<ITeacher> {
  constructor(tenant: TenantContext) {
    super(Teacher, tenant);
  }
}
