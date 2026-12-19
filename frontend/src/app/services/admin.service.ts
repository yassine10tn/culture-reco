import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  AdminStats, AdminUser, AdminUserPage, AdminUserPatch, AdminUserQuery, AuditEntry, PasswordReset,
} from '../models/admin.model';
import { API_URL } from './api-url';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/admin`;

  stats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.url}/stats`);
  }

  users(query: AdminUserQuery = {}): Observable<AdminUserPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<AdminUserPage>(`${this.url}/users`, { params });
  }

  updateUser(id: number, patch: AdminUserPatch): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`${this.url}/users/${id}`, patch);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/users/${id}`);
  }

  resetPassword(id: number): Observable<PasswordReset> {
    return this.http.post<PasswordReset>(`${this.url}/users/${id}/reset-password`, {});
  }

  audit(limit = 50): Observable<AuditEntry[]> {
    return this.http.get<AuditEntry[]>(`${this.url}/audit`, { params: { limit } });
  }
}
