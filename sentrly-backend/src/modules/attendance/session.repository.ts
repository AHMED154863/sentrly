import { ISession, Session } from './session.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class SessionRepository extends TenantRepository<ISession> {
  constructor(tenant: TenantContext) {
    super(Session, tenant);
  }
}
