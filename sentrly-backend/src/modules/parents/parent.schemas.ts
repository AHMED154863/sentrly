import { z } from 'zod';
import { PARENT_RELATIONS } from './parent.model';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const createParentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  relation: z.enum(PARENT_RELATIONS),
  userId: objectId.optional(),
  notes: z.string().trim().max(300).optional(),
});

export const updateParentSchema = createParentSchema.partial();

export const listParentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(120).optional(),
});

export const idParamSchema = z.object({ id: objectId });

export type CreateParentInput = z.infer<typeof createParentSchema>;
export type UpdateParentInput = z.infer<typeof updateParentSchema>;
export type ListParentsQuery = z.infer<typeof listParentsQuerySchema>;
