import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { LoginPage } from './features/auth/login-page';
import { HomePage } from './features/home/home-page';
import { StatusPage } from './features/status/status-page';

export const routes: Routes = [
  { path: '', component: HomePage, canActivate: [authGuard] },
  { path: 'login', component: LoginPage, canActivate: [guestGuard] },
  { path: 'status', component: StatusPage, canActivate: [authGuard] },
  { path: '**', redirectTo: '' },
];
