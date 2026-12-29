import { RequestHandler } from 'express';
import { AppError } from '../errors/app-error';

/**
 * Builds req.tenant from the authenticated user only.
 * There is deliberately no way to pass a centreId in the body, query or headers:
 * a client that sends one is ignored, not obeyed.
 */
export const requireTenant: RequestHandler = (req, _res, next) => {
  if (!req.auth || !req.auth.centreId) {
    return next(
      new AppError(403, 'TENANT_CONTEXT_REQUIRED', 'This endpoint is only available to a centre-scoped account'),
    );
  }
  req.tenant = {
    centreId: req.auth.centreId,
    userId: req.auth.userId,
    role: req.auth.role,
  };
  next();
};
