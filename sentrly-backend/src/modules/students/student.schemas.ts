import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const createStudentSchema = z.object({
  studentCode: z.string().trim().min(1).max(40),
  fullName: z.string().trim().min(2).max(120),
  gradeId: objectId.optional(),
  parentId: objectId.optional(),
});

export const updateStudentSchema = createStudentSchema
  .partial()
  .extend({ status: z.enum(['active', 'inactive']).optional() });

export const listStudentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['active', 'inactive', 'archived', 'all']).default('active'),
});

export const idParamSchema = z.object({ id: objectId });

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;
