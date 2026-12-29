import { RequestHandler } from 'express';
import { User } from '../../modules/users/user.model';
import { AppError } from '../errors/app-error';
import { asyncHandler } from '../utils/async-handler';
import { verifyAccessToken } from '../utils/jwt';

/**
 * Verifies the access token, then re-reads the user.
 * Reading the user on every request is what makes "disable this account" take effect
 * immediately instead of when the access token happens to expire.
 */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw AppError.unauthorized('MISSING_TOKEN', 'Send an Authorization header with a Bearer access token');
  }

  const payload = verifyAccessToken(header.slice('Bearer '.length).trim());
  const user = await User.findById(payload.sub).exec();

  if (!user) {
    throw AppError.unauthorized('USER_NOT_FOUND', 'The account behind this token no longer exists');
  }
  if (!user.isActive) {
    throw AppError.forbidden('ACCOUNT_DISABLED', 'This account has been disabled');
  }

  req.auth = {
    userId: user.id,
    centreId: user.centreId ? user.centreId.toString() : '',
    role: user.role,
  };
  next();
});
