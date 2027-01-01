import { Role } from './models';

export type Area = 'dashboard' | 'students' | 'attendance' | 'finance' | 'notifications' | 'parents' | 'children';

/**
 * Which roles may open which area of the dashboard.
 *
 * This mirrors the backend RBAC in each module's routes file under
 * sentrly-backend/src/modules/<module>/.
 * and never widens it. It is a navigation aid, not a security boundary: every
 * request is still authorised on the server, and the UI only decides what to offer.
 *
 * Where the spec left a role ambiguous, the narrower existing backend rule wins:
 * - accountant can read students and groups (backend allows it) but cannot scan
 *   or read attendance, so attendance is not offered;
 * - assistant can read the student list (needed to find a student) but has no
 *   finance or notification access;
 * - super_admin belongs to the platform, not to a centre, and has no centre data
 *   access at all, so no centre area is offered until platform routes exist.
 */
export const AREA_ROLES: Record<Area, Role[]> = {
  dashboard: ['centre_owner', 'centre_admin', 'accountant', 'teacher', 'assistant'],
  students: ['centre_owner', 'centre_admin', 'accountant', 'teacher', 'assistant'],
  attendance: ['centre_owner', 'centre_admin', 'teacher', 'assistant'],
  finance: ['centre_owner', 'centre_admin', 'accountant'],
  notifications: ['centre_owner', 'centre_admin', 'accountant'],
  parents: ['centre_owner', 'centre_admin', 'accountant', 'teacher'],
  // A parent is not staff: the only area they get is their own children.
  children: ['parent'],
};

export function canAccess(role: Role | null | undefined, area: Area): boolean {
  if (!role) {
    return false;
  }
  return AREA_ROLES[area].includes(role);
}

/** The areas a role may see in the sidebar, in display order. */
export function areasFor(role: Role | null | undefined): Area[] {
  const order: Area[] = ['dashboard', 'students', 'parents', 'attendance', 'finance', 'notifications', 'children'];
  return order.filter((area) => canAccess(role, area));
}

/**
 * Student data is read-only for a teacher: the backend refuses create, edit and
 * archive for that role, so the UI must not offer them.
 */
export const STUDENT_WRITERS: Role[] = ['centre_owner', 'centre_admin'];

export function canManageStudents(role: Role | null | undefined): boolean {
  return Boolean(role && STUDENT_WRITERS.includes(role));
}

export const AREA_LABELS: Record<Area, string> = {
  dashboard: 'لوحة المركز',
  students: 'الطلاب',
  attendance: 'الحضور',
  finance: 'الحسابات',
  notifications: 'الإشعارات',
  parents: 'أولياء الأمور',
  children: 'أبنائي',
};
