import { DecimalPipe, UpperCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Film } from '../../models/film.model';
import { AuthService } from '../../services/auth.service';
import { FeedbackService } from '../../services/feedback.service';
import { FilmService } from '../../services/film.service';
import { errorMessage } from '../../services/http-error';
import { posterGradient } from '../../utils/poster';

@Component({
  selector: 'app-film-detail',
  imports: [RouterLink, DecimalPipe, UpperCasePipe],
  template: `
    <div class="pt-8">
      <a routerLink="/films" class="nav-link inline-block">&larr; Retour au catalogue</a>

      @if (loading()) {
        <div class="glass mt-4 h-96 animate-pulse"></div>
      } @else if (error()) {
        <p class="alert-error mt-4">{{ error() }}</p>
      } @else if (film(); as f) {
        <article class="glass animate-fade-up mt-4 overflow-hidden">
          <div class="relative h-52 sm:h-72" [style.background]="gradient()">
            <span class="absolute -right-4 -bottom-10 text-[14rem] leading-none font-black text-white/10">{{ f.title.charAt(0) }}</span>
            <div class="absolute inset-0 bg-linear-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
            <div class="absolute right-6 bottom-6 left-6">
              <h1 class="text-3xl font-extrabold sm:text-5xl">{{ f.title }}</h1>
              <p class="mt-1 text-slate-300">{{ f.year }} &middot; {{ f.director || 'R&eacute;alisateur inconnu' }}</p>
            </div>
          </div>

          <div class="grid gap-8 p-6 sm:p-8 md:grid-cols-[2fr_1fr]">
            <div>
              <div class="flex flex-wrap gap-2">
                @for (g of f.genres; track g) {
                  <span class="rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-3 py-1 text-xs font-medium text-fuchsia-200">{{ g }}</span>
                }
              </div>

              <h2 class="mt-6 text-sm font-semibold tracking-wide text-slate-400 uppercase">Synopsis</h2>
              <p class="mt-2 leading-relaxed text-slate-200">{{ f.overview }}</p>

              @if (f.keywords.length > 0) {
                <h2 class="mt-6 text-sm font-semibold tracking-wide text-slate-400 uppercase">Mots-cl&eacute;s</h2>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  @for (k of f.keywords; track k) {
                    <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">{{ k }}</span>
                  }
                </div>
              }
            </div>

            <aside class="space-y-5">
              <div class="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
                <p class="text-4xl font-bold">&#9733; {{ f.vote_average | number: '1.1-1' }}</p>
                <p class="text-xs text-slate-400">sur 10</p>
              </div>

              <div class="flex gap-2">
                <button type="button" (click)="rate(f.id, 'like')" class="flex-1"
                        [class]="state() === 'like' ? 'btn-primary' : 'btn-ghost'">J'aime</button>
                <button type="button" (click)="rate(f.id, 'dislike')" class="flex-1"
                        [class]="state() === 'dislike' ? 'btn-primary' : 'btn-ghost'">Bof</button>
              </div>

              <dl class="space-y-3 text-sm">
                <div>
                  <dt class="text-slate-400">Casting</dt>
                  <dd class="mt-0.5">{{ f.cast.length > 0 ? f.cast.join(', ') : 'Non renseign\u00e9' }}</dd>
                </div>
                <div>
                  <dt class="text-slate-400">Pays</dt>
                  <dd class="mt-0.5">{{ f.countries.length > 0 ? f.countries.join(', ') : 'Non renseign\u00e9' }}</dd>
                </div>
                <div>
                  <dt class="text-slate-400">Langue originale</dt>
                  <dd class="mt-0.5">{{ f.language | uppercase }}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </article>
      }
    </div>
  `,
})
export class FilmDetail implements OnInit {
  /** Parametre de route :id (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly films = inject(FilmService);
  private readonly auth = inject(AuthService);
  private readonly feedbackService = inject(FeedbackService);

  protected readonly film = signal<Film | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly gradient = computed(() => posterGradient(this.film()?.id ?? 0));
  protected readonly state = computed(
    () => this.feedbackService.items().find((f) => f.movie_id === this.film()?.id)?.value ?? null,
  );

  ngOnInit(): void {
    const id = Number(this.id());
    if (Number.isNaN(id)) {
      this.error.set('Identifiant de film invalide');
      this.loading.set(false);
      return;
    }

    if (this.auth.isLoggedIn()) {
      this.feedbackService.load().subscribe({ error: () => undefined });
    }

    this.films.get(id).subscribe({
      next: (f) => {
        this.film.set(f);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'Film introuvable' : errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected rate(movieId: number, value: 'like' | 'dislike'): void {
    this.feedbackService.rate(movieId, value, `/films/${movieId}`);
  }
}