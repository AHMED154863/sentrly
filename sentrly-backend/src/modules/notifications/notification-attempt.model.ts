import { Schema, Types, model } from 'mongoose';

export interface INotificationAttempt {
  centreId: Types.ObjectId;
  notificationId: Types.ObjectId;
  attemptNumber: number;
  provider: string;
  outcome: 'sent' | 'failed';
  error?: string | null;
  startedAt: Date;
  finishedAt: Date;
  createdAt: Date;
}

const attemptSchema = new Schema<INotificationAttempt>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    notificationId: { type: Schema.Types.ObjectId, ref: 'Notification', required: true },
    attemptNumber: { type: Number, required: true },
    provider: { type: String, required: true },
    outcome: { type: String, enum: ['sent', 'failed'], required: true },
    error: { type: String, default: null },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

attemptSchema.index({ centreId: 1, notificationId: 1, attemptNumber: 1 }, { unique: true });

export const NotificationAttempt = model<INotificationAttempt>('NotificationAttempt', attemptSchema);
