import { IParent, Parent } from './parent.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class ParentRepository extends TenantRepository<IParent> {
  constructor(tenant: TenantContext) {
    super(Parent, tenant);
  }
}
