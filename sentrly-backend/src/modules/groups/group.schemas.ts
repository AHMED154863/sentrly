import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  subjectId: objectId.optional(),
  gradeId: objectId.optional(),
  teacherId: objectId.optional(),
  capacity: z.coerce.number().int().min(1).max(500).default(30),
  schedule: z
    .array(
      z.object({
        day: z.coerce.number().int().min(0).max(6),
        startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:mm'),
        endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:mm'),
      }),
    )
    .default([]),
});

export const updateGroupSchema = createGroupSchema.partial().extend({
  status: z.enum(['active', 'archived']).optional(),
});

export const listGroupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['active', 'archived', 'all']).default('active'),
});

export const enrollSchema = z.object({ studentId: objectId });

export const idParamSchema = z.object({ id: objectId });

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type ListGroupsQuery = z.infer<typeof listGroupsQuerySchema>;
