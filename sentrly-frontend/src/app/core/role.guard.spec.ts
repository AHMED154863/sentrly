import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { roleGuard } from './role.guard';
import { Role } from './models';

function runGuard(role: Role | null, loggedIn: boolean, area: 'finance' | 'attendance' | 'dashboard'): boolean | UrlTree {
  const authStub = {
    isLoggedIn: () => loggedIn,
    role: () => role,
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: authStub }],
  });
  return TestBed.runInInjectionContext(
    () => roleGuard(area)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as boolean | UrlTree,
  );
}

function redirectTo(result: boolean | UrlTree): string {
  return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : '(allowed)';
}

describe('roleGuard', () => {
  it('allows an owner into finance', () => {
    expect(runGuard('centre_owner', true, 'finance')).toBe(true);
  });

  it('sends a teacher who opens finance to the not-allowed page', () => {
    expect(redirectTo(runGuard('teacher', true, 'finance'))).toContain('/not-allowed');
  });

  it('allows a teacher into attendance', () => {
    expect(runGuard('teacher', true, 'attendance')).toBe(true);
  });

  it('sends an assistant who opens finance to the not-allowed page', () => {
    expect(redirectTo(runGuard('assistant', true, 'finance'))).toContain('/not-allowed');
  });

  it('sends a signed-out user to login, not to not-allowed', () => {
    expect(redirectTo(runGuard(null, false, 'dashboard'))).toBe('/login');
  });
});
