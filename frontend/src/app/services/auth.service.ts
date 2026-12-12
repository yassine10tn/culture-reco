import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { AuthResponse, RegisterPayload, Role, Session, User } from '../models/user.model';
import { API_URL } from './api-url';

const STORAGE_KEY = 'culture-reco-session';

/** Etat partage : la session est un signal lu par toute l'application. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _session = signal<Session | null>(this.restore());

  readonly session = this._session.asReadonly();
  readonly isLoggedIn = computed(() => this._session() !== null);
  readonly isAdmin = computed(() => this._session()?.role === 'admin');
  readonly username = computed(() => this._session()?.username ?? '');
  readonly role = computed<Role | null>(() => this._session()?.role ?? null);

  get token(): string | null {
    return this._session()?.token ?? null;
  }

  /** FastAPI (OAuth2PasswordRequestForm) attend du x-www-form-urlencoded. */
  login(username: string, password: string): Observable<AuthResponse> {
    const body = new HttpParams().set('username', username).set('password', password);
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, body).pipe(
      tap((res) =>
        this.start({ token: res.access_token, username: res.username, role: res.role }),
      ),
    );
  }

  register(payload: RegisterPayload): Observable<User> {
    return this.http.post<User>(`${API_URL}/auth/register`, payload);
  }

  me(): Observable<User> {
    return this.http.get<User>(`${API_URL}/auth/me`);
  }

  logout(): void {
    this._session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* stockage indisponible : on ignore */
    }
    void this.router.navigate(['/login']);
  }

  private start(session: Session): void {
    this._session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* stockage indisponible : on ignore */
    }
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const session = JSON.parse(raw) as Session;
      return this.isExpired(session.token) ? null : session;
    } catch {
      return null;
    }
  }

  /** Lit le champ "exp" du JWT (sans verifier la signature : c'est le role du serveur). */
  private isExpired(token: string): boolean {
    try {
      const payloadPart = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(payloadPart)) as { exp: number };
      return payload.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  }
}