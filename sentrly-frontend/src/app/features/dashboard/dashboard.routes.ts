import { Routes } from '@angular/router';

/** Loaded inside the authenticated shell, so the auth guard is already applied. */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./dashboard').then((m) => m.DashboardPage),
    title: 'لوحة المركز — سنترلي',
  },
];
