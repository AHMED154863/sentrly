import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { DashboardLayout } from './layouts/dashboard-layout';

/**
 * The shell only. Every feature owns its own route file and its own chunk,
 * loaded through loadChildren so nothing from one feature ships with another.
 *
 * Guards live here, not in the feature files: the authenticated shell carries
 * authGuard once, and everything inside it inherits that check.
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
        loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'students',
        loadChildren: () => import('./features/students/students.routes').then((m) => m.STUDENTS_ROUTES),
      },
      {
        path: 'attendance',
        loadChildren: () => import('./features/attendance/attendance.routes').then((m) => m.ATTENDANCE_ROUTES),
      },
      {
        path: 'finance',
        loadChildren: () => import('./features/finance/finance.routes').then((m) => m.FINANCE_ROUTES),
      },
      {
        path: 'notifications',
        loadChildren: () =>
          import('./features/notifications/notifications.routes').then((m) => m.NOTIFICATIONS_ROUTES),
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
