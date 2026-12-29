import crypto from 'crypto';

/** Refresh tokens and QR tokens are stored as hashes, never in plain text. */
export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function newId(): string {
  return crypto.randomUUID();
}
