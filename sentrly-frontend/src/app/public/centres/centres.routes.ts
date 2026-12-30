import { Routes } from '@angular/router';

/**
 * The public directory is deliberately separate from the authenticated app:
 * it has no auth guard, no dashboard shell and no tenant scope.
 */
export const PUBLIC_CENTRES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./centres').then((m) => m.CentresPage),
    title: 'دليل المراكز — سنترلي',
  },
  {
    path: ':id',
    loadComponent: () => import('./centre-details').then((m) => m.CentreDetailsPage),
    title: 'بيانات المركز — سنترلي',
  },
];
