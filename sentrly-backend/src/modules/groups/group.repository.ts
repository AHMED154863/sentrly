import { IGroup, Group } from './group.model';
import { IEnrollment, Enrollment } from './enrollment.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class GroupRepository extends TenantRepository<IGroup> {
  constructor(tenant: TenantContext) {
    super(Group, tenant);
  }
}

export class EnrollmentRepository extends TenantRepository<IEnrollment> {
  constructor(tenant: TenantContext) {
    super(Enrollment, tenant);
  }

  findActive(groupId: string, studentId: string) {
    return this.findOne({ groupId, studentId, status: 'active' });
  }

  countActive(groupId: string) {
    return this.count({ groupId, status: 'active' });
  }
}
