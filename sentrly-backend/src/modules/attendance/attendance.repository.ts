import { Attendance, IAttendance } from './attendance.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class AttendanceRepository extends TenantRepository<IAttendance> {
  constructor(tenant: TenantContext) {
    super(Attendance, tenant);
  }
}
