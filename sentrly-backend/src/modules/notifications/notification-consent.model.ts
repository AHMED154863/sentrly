import { Schema, Types, model } from 'mongoose';
import { NOTIFICATION_CHANNELS, NotificationChannel } from './notification.model';

/**
 * A parent's consent for one channel, with the date it was given and the date
 * it was withdrawn. SMS and WhatsApp are never used without a row here:
 * the platform handles children's data, so consent is a precondition, not a setting.
 */
export interface INotificationConsent {
  centreId: Types.ObjectId;
  studentId: Types.ObjectId;
  channel: NotificationChannel;
  grantedAt: Date;
  revokedAt?: Date | null;
  grantedBy: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const consentSchema = new Schema<INotificationConsent>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    channel: { type: String, enum: NOTIFICATION_CHANNELS, required: true },
    grantedAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    grantedBy: { type: String, required: true },
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

consentSchema.index({ centreId: 1, studentId: 1, channel: 1 }, { unique: true });

export const NotificationConsent = model<INotificationConsent>('NotificationConsent', consentSchema);
