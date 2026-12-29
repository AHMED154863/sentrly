import { Request } from 'express';
import { AppError } from '../errors/app-error';
import type { Role } from '../auth/roles';
import type { TenantContext } from '../tenant/tenant-context';

export interface AuthContext {
  userId: string;
  centreId: string;
  role: Role;
}

export function getAuth(req: Request): AuthContext {
  if (!req.auth) {
    throw AppError.unauthorized();
  }
  return req.auth;
}

export function getTenant(req: Request): TenantContext {
  if (!req.tenant) {
    throw new AppError(403, 'TENANT_CONTEXT_REQUIRED', 'This operation requires a centre-scoped session');
  }
  return req.tenant;
}
