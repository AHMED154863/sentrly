import { Routes } from '@angular/router';

/** Public authentication routes. No guard: these are how a session starts. */
export const AUTH_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./login').then((m) => m.LoginPage),
    title: 'دخول — سنترلي',
  },
];
