import type { AuthContext } from '../common/http/request-context';
import type { TenantContext } from '../common/tenant/tenant-context';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      tenant?: TenantContext;
    }
  }
}

export {};
