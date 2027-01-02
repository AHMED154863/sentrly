import { Routes } from '@angular/router';

export const CHILDREN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./children').then((m) => m.ChildrenPage),
    title: 'أبنائي — سنترلي',
  },
  {
    path: ':id',
    loadComponent: () => import('./child-detail').then((m) => m.ChildDetailPage),
    title: 'تفاصيل الابن — سنترلي',
  },
];
