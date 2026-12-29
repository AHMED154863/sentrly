import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');
const piastres = z.coerce.number().int().min(0).max(100_000_000);

export const createFeeSchema = z.object({
  studentId: objectId,
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM'),
  amountDue: piastres,
  discount: piastres.default(0),
  dueDate: z.coerce.date(),
  note: z.string().trim().max(200).optional(),
});

export const createPaymentSchema = z.object({
  feeRecordId: objectId,
  amount: z.coerce.number().int().min(1).max(100_000_000),
  method: z.enum(['cash', 'bank_transfer', 'other']),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.coerce.date().optional(),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  studentId: objectId.optional(),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
});

export const idParamSchema = z.object({ id: objectId });

export type CreateFeeInput = z.infer<typeof createFeeSchema>;
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
