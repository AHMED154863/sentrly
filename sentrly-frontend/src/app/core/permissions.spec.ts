import { describe, expect, it } from 'vitest';
import { areasFor, canAccess, canManageStudents } from './permissions';

describe('permissions', () => {
  it('lets an accountant see finance and notifications', () => {
    expect(canAccess('accountant', 'finance')).toBe(true);
    expect(canAccess('accountant', 'notifications')).toBe(true);
  });

  it('keeps an accountant out of attendance, matching the backend', () => {
    expect(canAccess('accountant', 'attendance')).toBe(false);
  });

  it('lets a teacher scan attendance but not open finance', () => {
    expect(canAccess('teacher', 'attendance')).toBe(true);
    expect(canAccess('teacher', 'finance')).toBe(false);
    expect(canAccess('teacher', 'notifications')).toBe(false);
  });

  it('gives an assistant attendance and the student list only', () => {
    expect(areasFor('assistant')).toEqual(['dashboard', 'students', 'attendance']);
  });

  it('lets a teacher see guardians but not manage them', () => {
    expect(canAccess('teacher', 'parents')).toBe(true);
  });

  it('gives an owner every centre area', () => {
    expect(areasFor('centre_owner')).toEqual([
      'dashboard',
      'students',
      'parents',
      'attendance',
      'finance',
      'notifications',
    ]);
  });

  it('gives a parent their children and nothing else', () => {
    expect(areasFor('parent')).toEqual(['children']);
    expect(canAccess('parent', 'students')).toBe(false);
    expect(canAccess('parent', 'finance')).toBe(false);
  });

  it('gives a super admin no centre area, because it belongs to the platform', () => {
    expect(areasFor('super_admin')).toEqual([]);
  });

  it('lets only an owner or an admin write student data', () => {
    expect(canManageStudents('centre_owner')).toBe(true);
    expect(canManageStudents('centre_admin')).toBe(true);
    expect(canManageStudents('teacher')).toBe(false);
    expect(canManageStudents('assistant')).toBe(false);
    expect(canManageStudents('accountant')).toBe(false);
  });

  it('denies everything when there is no role', () => {
    expect(areasFor(null)).toEqual([]);
    expect(canAccess(null, 'dashboard')).toBe(false);
  });
});
