import { Schema, Types, model } from 'mongoose';

export const NOTIFICATION_TYPES = ['absence', 'late', 'payment_due', 'payment_received', 'exam_result'] as const;
export const NOTIFICATION_CHANNELS = ['email', 'sms', 'whatsapp'] as const;
export const NOTIFICATION_STATUSES = ['pending', 'processing', 'sent', 'failed'] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export interface INotification {
  centreId: Types.ObjectId;
  /** Unique per centre: the same event can never create two messages. */
  eventKey: string;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  studentId?: Types.ObjectId | null;
  recipient: string;
  subject?: string;
  body: string;
  payload?: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  lastError?: string | null;
  scheduledFor: Date;
  sentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    eventKey: { type: String, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    channel: { type: String, enum: NOTIFICATION_CHANNELS, required: true },
    status: { type: String, enum: NOTIFICATION_STATUSES, default: 'pending' },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', default: null },
    recipient: { type: String, required: true },
    subject: { type: String, trim: true },
    body: { type: String, required: true },
    payload: { type: Schema.Types.Mixed },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    lastError: { type: String, default: null },
    scheduledFor: { type: Date, default: () => new Date() },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ centreId: 1, eventKey: 1 }, { unique: true });
notificationSchema.index({ centreId: 1, status: 1, createdAt: -1 });

export const Notification = model<INotification>('Notification', notificationSchema);
