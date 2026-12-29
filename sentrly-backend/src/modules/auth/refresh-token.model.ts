import { Schema, Types, model } from 'mongoose';

export interface IRefreshToken {
  userId: Types.ObjectId;
  centreId?: Types.ObjectId | null;
  jti: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  replacedByJti?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', default: null },
    jti: { type: String, required: true, unique: true },
    // sha256 of the signed token: a database leak must not hand over usable sessions.
    tokenHash: { type: String, required: true, index: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByJti: { type: String, default: null },
  },
  { timestamps: true },
);

// MongoDB deletes expired rows by itself; the service still checks expiry explicitly.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = model<IRefreshToken>('RefreshToken', refreshTokenSchema);
