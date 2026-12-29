import { IStudent, Student } from './student.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class StudentRepository extends TenantRepository<IStudent> {
  constructor(tenant: TenantContext) {
    super(Student, tenant);
  }

  findByQrTokenHash(qrTokenHash: string) {
    return this.findOne({ qrTokenHash });
  }
}
