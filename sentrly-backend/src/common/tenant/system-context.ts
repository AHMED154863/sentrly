import { Types } from 'mongoose';
import type { TenantContext } from './tenant-context';

/**
 * Background work (the notification worker) is not a user request, but it still
 * belongs to exactly one centre. The centreId comes from the job, which came from
 * the stored notification record - never from an HTTP request.
 */
export function systemTenant(centreId: string | Types.ObjectId): TenantContext {
  return { centreId: centreId.toString(), userId: 'system', role: 'centre_owner' };
}
