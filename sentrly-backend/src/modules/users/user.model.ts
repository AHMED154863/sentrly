import { Schema, Types, model } from 'mongoose';
import { ROLES, Role } from '../../common/auth/roles';

export interface IUser {
  centreId?: Types.ObjectId | null;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    centreId: {
      type: Schema.Types.ObjectId,
      ref: 'Centre',
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    // Login is by email, so the address is unique across the whole platform,
    // not per centre. The centre is decided by the account, not by what is typed at login.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.pre('validate', function ensureCentre(next) {
  if (this.role !== 'super_admin' && !this.centreId) {
    next(new Error('A centre user must belong to a centre'));
    return;
  }
  next();
});

export const User = model<IUser>('User', userSchema);
