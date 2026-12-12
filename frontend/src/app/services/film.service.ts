import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Film, FilmInput, FilmPage, FilmQuery } from '../models/film.model';
import { API_URL } from './api-url';

@Injectable({ providedIn: 'root' })
export class FilmService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/films`;

  list(query: FilmQuery = {}): Observable<FilmPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<FilmPage>(this.url, { params });
  }

  genres(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/genres`);
  }

  get(id: number): Observable<Film> {
    return this.http.get<Film>(`${this.url}/${id}`);
  }

  create(film: FilmInput): Observable<Film> {
    return this.http.post<Film>(this.url, film);
  }

  update(id: number, film: FilmInput): Observable<Film> {
    return this.http.put<Film>(`${this.url}/${id}`, film);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}