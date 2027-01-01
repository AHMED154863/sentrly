import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { roleGuard } from './core/role.guard';
import { DashboardLayout } from './layouts/dashboard-layout';

/**
 * The shell only. Every feature owns its own route file and its own chunk,
 * loaded through loadChildren so nothing from one feature ships with another.
 *
 * Guards live here, not in the feature files: the authenticated shell carries
 * authGuard once, and each feature carries roleGuard(area) so a role that cannot
 * use a screen never sees it render. The backend still authorises every request;
 * these guards only stop the UI from offering locked doors.
 */
export const routes: Routes = [
  {
    path: 'login',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    component: DashboardLayout,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        canActivate: [roleGuard('dashboard')],
        loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'students',
        canActivate: [roleGuard('students')],
        loadChildren: () => import('./features/students/students.routes').then((m) => m.STUDENTS_ROUTES),
      },
      {
        path: 'attendance',
        canActivate: [roleGuard('attendance')],
        loadChildren: () => import('./features/attendance/attendance.routes').then((m) => m.ATTENDANCE_ROUTES),
      },
      {
        path: 'finance',
        canActivate: [roleGuard('finance')],
        loadChildren: () => import('./features/finance/finance.routes').then((m) => m.FINANCE_ROUTES),
      },
      {
        path: 'parents',
        canActivate: [roleGuard('parents')],
        loadChildren: () => import('./features/parents/parents.routes').then((m) => m.PARENTS_ROUTES),
      },
      {
        path: 'children',
        canActivate: [roleGuard('children')],
        loadChildren: () => import('./features/children/children.routes').then((m) => m.CHILDREN_ROUTES),
      },
      {
        path: 'notifications',
        canActivate: [roleGuard('notifications')],
        loadChildren: () =>
          import('./features/notifications/notifications.routes').then((m) => m.NOTIFICATIONS_ROUTES),
      },
      {
        path: 'not-allowed',
        loadComponent: () => import('./shared/not-allowed/not-allowed').then((m) => m.NotAllowedPage),
        title: 'مش مسموح — سنترلي',
      },
    ],
  },
  {
    path: 'centres',
    loadChildren: () => import('./public/centres/centres.routes').then((m) => m.PUBLIC_CENTRES_ROUTES),
  },
  {
    path: '**',
    loadComponent: () => import('./shared/not-found/not-found').then((m) => m.NotFoundPage),
    title: 'الصفحة مش موجودة — سنترلي',
  },
];
