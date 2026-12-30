import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Area, canAccess } from './permissions';

/**
 * Blocks a route for a role that cannot use it, before the screen renders and
 * starts firing requests that would come back 403. The backend remains the real
 * check; this only stops the app from showing a door that is locked.
 */
export function roleGuard(area: Area): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }
    if (!canAccess(auth.role(), area)) {
      return router.createUrlTree(['/not-allowed'], { queryParams: { from: area } });
    }
    return true;
  };
}
