import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const scanSchema = z.object({
  sessionId: objectId,
  qrToken: z.string().trim().min(8).max(200),
  scannedAt: z.coerce.date().optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  source: z.enum(['online', 'offline_sync']).default('online'),
});

export const idParamSchema = z.object({ id: objectId });

export type ScanInput = z.infer<typeof scanSchema>;
