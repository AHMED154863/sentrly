import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../errors/app-error';
import type { Role } from '../auth/roles';

export interface AccessTokenPayload {
  sub: string;
  centreId: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  familyId: string;
  type: 'refresh';
}

const ISSUER = 'sentrly';
const AUDIENCE = 'sentrly-api';
const SIGN_OPTIONS: jwt.SignOptions = { issuer: ISSUER, audience: AUDIENCE };
const VERIFY_OPTIONS: jwt.VerifyOptions = { issuer: ISSUER, audience: AUDIENCE };

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    ...SIGN_OPTIONS,
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: Omit<RefreshTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    ...SIGN_OPTIONS,
    expiresIn: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, VERIFY_OPTIONS) as jwt.JwtPayload & Partial<AccessTokenPayload>;
  if (decoded.type !== 'access' || !decoded.sub) {
    throw AppError.unauthorized('INVALID_TOKEN', 'The access token is not valid');
  }
  return {
    sub: String(decoded.sub),
    centreId: String(decoded.centreId ?? ''),
    role: decoded.role as Role,
    type: 'access',
  };
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, VERIFY_OPTIONS) as jwt.JwtPayload & Partial<RefreshTokenPayload>;
  if (decoded.type !== 'refresh' || !decoded.sub || !decoded.jti || !decoded.familyId) {
    throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'The refresh token is not valid');
  }
  return {
    sub: String(decoded.sub),
    jti: String(decoded.jti),
    familyId: String(decoded.familyId),
    type: 'refresh',
  };
}
