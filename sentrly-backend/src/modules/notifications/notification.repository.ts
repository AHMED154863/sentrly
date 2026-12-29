import { INotification, Notification } from './notification.model';
import { INotificationAttempt, NotificationAttempt } from './notification-attempt.model';
import { INotificationConsent, NotificationConsent } from './notification-consent.model';
import { TenantContext } from '../../common/tenant/tenant-context';
import { TenantRepository } from '../../common/tenant/tenant-repository';

export class NotificationRepository extends TenantRepository<INotification> {
  constructor(tenant: TenantContext) {
    super(Notification, tenant);
  }

  findByEventKey(eventKey: string) {
    return this.findOne({ eventKey });
  }
}

export class NotificationAttemptRepository extends TenantRepository<INotificationAttempt> {
  constructor(tenant: TenantContext) {
    super(NotificationAttempt, tenant);
  }
}

export class NotificationConsentRepository extends TenantRepository<INotificationConsent> {
  constructor(tenant: TenantContext) {
    super(NotificationConsent, tenant);
  }

  findActive(studentId: string, channel: string) {
    return this.findOne({ studentId, channel, revokedAt: null });
  }
}
