import { Schema, Types, model } from 'mongoose';

export interface ISession {
  centreId: Types.ObjectId;
  groupId: Types.ObjectId;
  startsAt: Date;
  endsAt: Date;
  graceMinutes: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    graceMinutes: { type: Number, default: 10, min: 0 },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' },
  },
  { timestamps: true },
);

sessionSchema.index({ centreId: 1, groupId: 1, startsAt: -1 });

export const Session = model<ISession>('Session', sessionSchema);
