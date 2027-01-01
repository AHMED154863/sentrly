import { Routes } from '@angular/router';

export const PARENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./parents').then((m) => m.ParentsPage),
    title: 'أولياء الأمور — سنترلي',
  },
];
