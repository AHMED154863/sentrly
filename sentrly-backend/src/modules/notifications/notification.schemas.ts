import { z } from 'zod';
import { NOTIFICATION_CHANNELS, NOTIFICATION_STATUSES, NOTIFICATION_TYPES } from './notification.model';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const createNotificationSchema = z.object({
  type: z.enum(NOTIFICATION_TYPES),
  channel: z.enum(NOTIFICATION_CHANNELS),
  studentId: objectId.optional(),
  recipient: z.string().trim().min(3).max(200),
  subject: z.string().trim().max(150).optional(),
  body: z.string().trim().min(1).max(2000),
  eventKey: z.string().trim().min(3).max(200).optional(),
  scheduledFor: z.coerce.date().optional(),
  payload: z.record(z.unknown()).optional(),
});

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(NOTIFICATION_STATUSES).optional(),
  channel: z.enum(NOTIFICATION_CHANNELS).optional(),
  type: z.enum(NOTIFICATION_TYPES).optional(),
  studentId: objectId.optional(),
});

export const grantConsentSchema = z.object({
  studentId: objectId,
  channel: z.enum(NOTIFICATION_CHANNELS),
  note: z.string().trim().max(200).optional(),
});

export const consentParamsSchema = z.object({
  studentId: objectId,
  channel: z.enum(NOTIFICATION_CHANNELS),
});

export const idParamSchema = z.object({ id: objectId });

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type GrantConsentInput = z.infer<typeof grantConsentSchema>;
