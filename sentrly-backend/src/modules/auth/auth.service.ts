import { HydratedDocument } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { env } from '../../config/env';
import { newId, sha256 } from '../../common/utils/crypto';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../common/utils/jwt';
import { verifyPassword } from '../../common/utils/password';
import { IUser, User } from '../users/user.model';
import { RefreshToken } from './refresh-token.model';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: IUser['role'];
  centreId: string | null;
}

export function toPublicUser(user: HydratedDocument<IUser>): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    centreId: user.centreId ? user.centreId.toString() : null,
  };
}

async function issueTokens(user: HydratedDocument<IUser>, familyId?: string) {
  const jti = newId();
  const family = familyId ?? newId();
  const accessToken = signAccessToken({
    sub: user.id,
    centreId: user.centreId ? user.centreId.toString() : '',
    role: user.role,
  });
  const refreshToken = signRefreshToken({ sub: user.id, jti, familyId: family });

  await RefreshToken.create({
    userId: user._id,
    centreId: user.centreId ?? null,
    jti,
    // Only the hash is stored: a database dump cannot be replayed as a session.
    tokenHash: sha256(refreshToken),
    familyId: family,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
  });

  return { accessToken, refreshToken, jti, familyId: family };
}

export async function login(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash').exec();

  // The same message for an unknown email and a wrong password: no account enumeration.
  const invalid = AppError.unauthorized('INVALID_CREDENTIALS', 'Email or password is incorrect');
  if (!user) {
    throw invalid;
  }
  const passwordOk = await verifyPassword(input.password, user.passwordHash);
  if (!passwordOk) {
    throw invalid;
  }
  if (!user.isActive) {
    throw AppError.forbidden('ACCOUNT_DISABLED', 'This account has been disabled');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokens(user);
  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user: toPublicUser(user) };
}

/**
 * Rotation: every refresh revokes the token it used and issues a new pair.
 * If a token that was already rotated comes back, someone is replaying a stolen
 * token, so the whole family is revoked and the person signs in again.
 */
export async function refresh(rawToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'The refresh token is not valid or has expired');
  }

  const stored = await RefreshToken.findOne({ jti: payload.jti }).exec();
  if (!stored || stored.tokenHash !== sha256(rawToken)) {
    throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'The refresh token is not valid or has expired');
  }

  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ).exec();
    throw AppError.unauthorized('REFRESH_TOKEN_REUSED', 'This session was already rotated. Please sign in again.');
  }

  if (stored.expiresAt.getTime() <= Date.now()) {
    throw AppError.unauthorized('REFRESH_TOKEN_EXPIRED', 'This session has expired. Please sign in again.');
  }

  const user = await User.findById(stored.userId).exec();
  if (!user) {
    throw AppError.unauthorized('USER_NOT_FOUND', 'The account behind this session no longer exists');
  }
  if (!user.isActive) {
    throw AppError.forbidden('ACCOUNT_DISABLED', 'This account has been disabled');
  }

  const next = await issueTokens(user, stored.familyId);
  stored.revokedAt = new Date();
  stored.replacedByJti = next.jti;
  await stored.save();

  return { accessToken: next.accessToken, refreshToken: next.refreshToken, user: toPublicUser(user) };
}

export async function logout(rawToken: string) {
  const stored = await RefreshToken.findOne({ tokenHash: sha256(rawToken) }).exec();
  if (stored) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }
  // Logout is idempotent: an unknown or already revoked token is not an error.
  return { revoked: Boolean(stored) };
}
