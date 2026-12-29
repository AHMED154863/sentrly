export const ROLES = [
  'super_admin',
  'centre_owner',
  'centre_admin',
  'accountant',
  'teacher',
  'assistant',
  'parent',
] as const;

export type Role = (typeof ROLES)[number];

/** Roles that belong to one centre and therefore always carry a centreId. */
export const CENTRE_ROLES: Role[] = ['centre_owner', 'centre_admin', 'accountant', 'teacher', 'assistant', 'parent'];
