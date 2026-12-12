import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { Feedback, FeedbackValue } from '../models/film.model';
import { API_URL } from './api-url';
import { AuthService } from './auth.service';
import { errorMessage } from './http-error';
import { ToastService } from './toast.service';

/** Etat partage : likes / dislikes de l'utilisateur connecte. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly url = `${API_URL}/feedback`;

  private readonly _items = signal<Feedback[]>([]);
  readonly items = this._items.asReadonly();

  load(): Observable<Feedback[]> {
    return this.http.get<Feedback[]>(this.url).pipe(tap((list) => this._items.set(list)));
  }

  set(movieId: number, value: FeedbackValue): Observable<Feedback> {
    return this.http.post<Feedback>(this.url, { movie_id: movieId, value }).pipe(
      tap((fb) =>
        this._items.update((list) => [...list.filter((f) => f.movie_id !== fb.movie_id), fb]),
      ),
    );
  }

  remove(movieId: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${movieId}`).pipe(
      tap(() => this._items.update((list) => list.filter((f) => f.movie_id !== movieId))),
    );
  }

  clear(): void {
    this._items.set([]);
  }

  /**
   * Action utilisateur : cliquer sur "j'aime" / "bof".
   * Un second clic sur la meme valeur retire la note.
   */
  rate(movieId: number, value: FeedbackValue, returnUrl = '/films'): void {
    if (!this.auth.isLoggedIn()) {
      this.toast.info('Connecte-toi pour noter un film');
      void this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    const current = this._items().find((f) => f.movie_id === movieId)?.value;
    const request: Observable<unknown> =
      current === value ? this.remove(movieId) : this.set(movieId, value);

    request.subscribe({
      next: () =>
        this.toast.success(
          current === value
            ? 'Note retir\u00e9e'
            : value === 'like'
              ? 'Ajout\u00e9 \u00e0 tes films aim\u00e9s'
              : 'Not\u00e9 comme non aim\u00e9',
        ),
      error: (err: HttpErrorResponse) => this.toast.error(errorMessage(err)),
    });
  }
}