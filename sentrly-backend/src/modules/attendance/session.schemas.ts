import { z } from 'zod';

export const createSessionSchema = z.object({
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  graceMinutes: z.coerce.number().int().min(0).max(120).default(10),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
