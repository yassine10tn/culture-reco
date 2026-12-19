import { Routes } from '@angular/router';

import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';

/** Toutes les pages sont chargees en lazy loading (loadComponent). */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'films',
    loadComponent: () => import('./pages/films/films').then((m) => m.Films),
  },
  {
    path: 'films/:id',
    loadComponent: () => import('./pages/film-detail/film-detail').then((m) => m.FilmDetail),
  },
  {
    path: 'chat',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/chat/chat').then((m) => m.Chat),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('admin')],
    loadComponent: () => import('./pages/admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/admin/admin-dashboard').then((m) => m.AdminDashboard),
      },
      {
        path: 'users',
        loadComponent: () => import('./pages/admin/admin-users').then((m) => m.AdminUsers),
      },
      {
        path: 'films',
        loadComponent: () => import('./pages/admin/admin-films').then((m) => m.AdminFilms),
      },
      {
        path: 'films/new',
        loadComponent: () => import('./pages/admin/film-form').then((m) => m.FilmForm),
      },
      {
        path: 'films/:id/edit',
        loadComponent: () => import('./pages/admin/film-form').then((m) => m.FilmForm),
      },
      {
        path: 'audit',
        loadComponent: () => import('./pages/admin/admin-audit').then((m) => m.AdminAudit),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
