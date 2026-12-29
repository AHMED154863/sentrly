import { z } from 'zod';

const centreRoles = ['centre_owner', 'centre_admin', 'accountant', 'teacher', 'assistant', 'parent'] as const;

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  role: z.enum(centreRoles),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
