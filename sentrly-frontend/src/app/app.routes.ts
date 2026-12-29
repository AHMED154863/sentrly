import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { DashboardLayout } from './layouts/dashboard-layout';
import { PublicLayout } from './public/public-layout';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login').then((m) => m.LoginPage) },
  {
    path: '',
    component: DashboardLayout,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.DashboardPage) },
      { path: 'students', loadComponent: () => import('./features/students/students').then((m) => m.StudentsPage) },
      { path: 'attendance', loadComponent: () => import('./features/attendance/attendance').then((m) => m.AttendancePage) },
      { path: 'finance', loadComponent: () => import('./features/finance/finance').then((m) => m.FinancePage) },
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications').then((m) => m.NotificationsPage) },
    ],
  },
  {
    path: 'centres',
    component: PublicLayout,
    children: [
      { path: '', loadComponent: () => import('./public/centres/centres').then((m) => m.CentresPage) },
      { path: ':id', loadComponent: () => import('./public/centres/centre-details').then((m) => m.CentreDetailsPage) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
