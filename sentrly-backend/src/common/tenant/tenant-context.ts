import { Types } from 'mongoose';
import { AppError } from '../errors/app-error';
import type { Role } from '../auth/roles';

/**
 * The only trusted description of "which centre am I working on".
 * It is built from the authenticated user, never from the request body or query string.
 */
export interface TenantContext {
  centreId: string;
  userId: string;
  role: Role;
}

export interface TenantFilter {
  centreId: Types.ObjectId;
}

export function getTenantFilter(tenant: TenantContext | undefined): TenantFilter {
  if (!tenant || !tenant.centreId) {
    throw new AppError(403, 'TENANT_CONTEXT_REQUIRED', 'This operation requires a centre-scoped session');
  }
  if (!Types.ObjectId.isValid(tenant.centreId)) {
    throw new AppError(403, 'TENANT_CONTEXT_REQUIRED', 'The session does not carry a valid centre');
  }
  return { centreId: new Types.ObjectId(tenant.centreId) };
}

export function toObjectId(id: string, field = 'id'): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', `"${field}" is not a valid id`);
  }
  return new Types.ObjectId(id);
}
