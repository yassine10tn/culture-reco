import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { FilmCard } from '../../components/film-card/film-card';
import { Pagination } from '../../components/pagination/pagination';
import { FeedbackValue, FilmPage, FilmQuery } from '../../models/film.model';
import { AuthService } from '../../services/auth.service';
import { FeedbackService } from '../../services/feedback.service';
import { FilmService } from '../../services/film.service';
import { errorMessage } from '../../services/http-error';

@Component({
  selector: 'app-films',
  imports: [ReactiveFormsModule, FilmCard, Pagination],
  template: `
    <section class="animate-fade-up pt-8">
      <h1 class="text-3xl font-extrabold sm:text-4xl">Catalogue <span class="text-gradient">de films</span></h1>
      <p class="mt-1 text-slate-400">Recherche par titre, filtre par genre et par ann&eacute;e.</p>

      <form [formGroup]="form" class="glass mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1fr_1fr_auto]">
        <input type="search" formControlName="q" placeholder="Rechercher un titre..." aria-label="Recherche" class="field" />
        <select formControlName="genre" aria-label="Genre" class="field">
          <option value="">Tous les genres</option>
          @for (g of genres(); track g) {
            <option [value]="g">{{ g }}</option>
          }
        </select>
        <input type="number" formControlName="yearMin" min="1900" max="2030" placeholder="Ann&eacute;e min" aria-label="Ann&eacute;e minimum" class="field" />
        <input type="number" formControlName="yearMax" min="1900" max="2030" placeholder="Ann&eacute;e max" aria-label="Ann&eacute;e maximum" class="field" />
        <button type="button" class="btn-ghost" (click)="reset()">R&eacute;initialiser</button>
      </form>

      @if (error()) {
        <div class="alert-error animate-fade-in mt-6 flex items-center justify-between gap-4">
          <span>{{ error() }}</span>
          <button type="button" class="btn-ghost !px-4 !py-1.5 text-sm" (click)="retry()">R&eacute;essayer</button>
        </div>
      }

      @if (result(); as r) {
        <p class="mt-6 text-sm text-slate-400">
          <strong class="text-white">{{ r.total }}</strong> film{{ r.total > 1 ? 's' : '' }} trouv&eacute;{{ r.total > 1 ? 's' : '' }}
        </p>

        <div class="mt-4 grid gap-5 transition-opacity duration-300 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
             [class.opacity-50]="loading()">
          @for (film of r.items; track film.id) {
            <app-film-card [film]="film" [feedback]="ratings().get(film.id) ?? null"
                           (rate)="rate(film.id, $event)" />
          } @empty {
            <div class="glass col-span-full p-12 text-center">
              <p class="text-lg font-semibold">Aucun film ne correspond &agrave; ta recherche</p>
              <p class="mt-1 text-sm text-slate-400">Essaie un autre titre ou retire un filtre.</p>
              <button type="button" class="btn-primary mt-5" (click)="reset()">R&eacute;initialiser les filtres</button>
            </div>
          }
        </div>

        <app-pagination [page]="currentPage()" [pages]="pages()" (pageChange)="setPage($event)" />
      } @else if (!error()) {
        <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          @for (i of skeletons; track i) {
            <div class="glass h-80 animate-pulse"></div>
          }
        </div>
      }
    </section>
  `,
})
export class Films implements OnInit {
  private readonly filmService = inject(FilmService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly auth = inject(AuthService);
  private readonly title = inject(Title);

  protected readonly skeletons = [1, 2, 3, 4, 5, 6, 7, 8];

  protected readonly form = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    genre: new FormControl('', { nonNullable: true }),
    yearMin: new FormControl<number | null>(null),
    yearMax: new FormControl<number | null>(null),
  });

  protected readonly query = signal<FilmQuery>({ page: 1, page_size: 12 });
  protected readonly result = signal<FilmPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly genres = signal<string[]>([]);

  protected readonly currentPage = computed(() => this.query().page ?? 1);
  protected readonly pages = computed(() => {
    const r = this.result();
    return r ? Math.max(1, Math.ceil(r.total / r.page_size)) : 1;
  });
  protected readonly ratings = computed(
    () => new Map(this.feedbackService.items().map((f) => [f.movie_id, f.value] as const)),
  );

  constructor() {
    // 1) Formulaire -> debounceTime(350) -> mise a jour de la requete (page 1)
    this.form.valueChanges
      .pipe(
        debounceTime(350),
        map(() => this.form.getRawValue()),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(),
      )
      .subscribe((v) =>
        this.query.update((q) => ({
          ...q,
          q: v.q.trim() || undefined,
          genre: v.genre || undefined,
          year_min: v.yearMin ?? undefined,
          year_max: v.yearMax ?? undefined,
          page: 1,
        })),
      );

    // 2) Requete -> switchMap : une nouvelle recherche annule la precedente
    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((q) =>
          this.filmService.list(q).pipe(
            catchError((err: HttpErrorResponse) => {
              this.error.set(errorMessage(err));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        if (page) {
          this.result.set(page);
        }
        this.loading.set(false);
      });

    // 3) effect() justifie : synchronise le titre de l'onglet (systeme externe)
    effect(() => {
      const r = this.result();
      this.title.setTitle(r ? `Catalogue (${r.total}) - Culture Reco` : 'Catalogue - Culture Reco');
    });
  }

  ngOnInit(): void {
    this.filmService.genres().subscribe({ next: (g) => this.genres.set(g), error: () => undefined });
    if (this.auth.isLoggedIn()) {
      this.feedbackService.load().subscribe({ error: () => undefined });
    } else {
      this.feedbackService.clear();
    }
  }

  protected rate(movieId: number, value: FeedbackValue): void {
    this.feedbackService.rate(movieId, value, '/films');
  }

  protected setPage(page: number): void {
    this.query.update((q) => ({ ...q, page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected reset(): void {
    this.form.reset({ q: '', genre: '', yearMin: null, yearMax: null });
  }

  protected retry(): void {
    this.query.update((q) => ({ ...q }));
  }
}