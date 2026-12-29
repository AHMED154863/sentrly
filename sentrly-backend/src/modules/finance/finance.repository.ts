import { FeeRecord, IFeeRecord } from './fee-record.model';
import { IPayment, Payment } from './payment.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class FeeRecordRepository extends TenantRepository<IFeeRecord> {
  constructor(tenant: TenantContext) {
    super(FeeRecord, tenant);
  }
}

export class PaymentRepository extends TenantRepository<IPayment> {
  constructor(tenant: TenantContext) {
    super(Payment, tenant);
  }
}
