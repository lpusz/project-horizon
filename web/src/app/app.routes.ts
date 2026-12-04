import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { LoginPage } from './features/auth/login-page';
import { ApplicationsPage } from './features/applications/applications-page';
import { StatusPage } from './features/status/status-page';

export const routes: Routes = [
  { path: '', component: ApplicationsPage, canActivate: [authGuard] },
  { path: 'login', component: LoginPage, canActivate: [guestGuard] },
  { path: 'status', component: StatusPage, canActivate: [authGuard] },
  {
    path: 'settings/api-keys',
    loadComponent: () => import('./features/api-keys/api-keys-page').then((m) => m.ApiKeysPage),
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: '' },
];
