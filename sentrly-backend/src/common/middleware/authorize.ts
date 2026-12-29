import { RequestHandler } from 'express';
import { AppError } from '../errors/app-error';
import type { Role } from '../auth/roles';

/** Role check in the backend, not in the UI. Hiding a button is not a permission. */
export function authorize(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(AppError.unauthorized());
    }
    if (!roles.includes(req.auth.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Your role is not allowed to perform this action'));
    }
    next();
  };
}
