import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';

import { Pagination } from '../../components/pagination/pagination';
import { Spinner } from '../../components/spinner/spinner';
import { Film, FilmPage, FilmQuery } from '../../models/film.model';
import { FilmService } from '../../services/film.service';
import { errorMessage } from '../../services/http-error';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-admin-films',
  imports: [ReactiveFormsModule, RouterLink, Pagination, Spinner, DecimalPipe],
  template: `
    <section class="animate-fade-up pt-8">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-3xl font-extrabold sm:text-4xl">Gestion <span class="text-gradient">des films</span></h1>
          <p class="mt-1 text-slate-400">Zone r&eacute;serv&eacute;e au r&ocirc;le <strong class="text-amber-300">admin</strong>.</p>
        </div>
        <a routerLink="/admin/films/new" class="btn-primary">+ Nouveau film</a>
      </div>

      <div class="glass mt-6 p-4">
        <input type="search" [formControl]="search" placeholder="Rechercher un titre..." aria-label="Recherche" class="field" />
      </div>

      @if (error()) {
        <p class="alert-error mt-6">{{ error() }}</p>
      }

      @if (result(); as r) {
        <div class="glass mt-6 overflow-x-auto transition-opacity duration-300" [class.opacity-50]="loading()">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
              <tr>
                <th class="px-4 py-3">Titre</th>
                <th class="px-4 py-3">Ann&eacute;e</th>
                <th class="hidden px-4 py-3 md:table-cell">Genres</th>
                <th class="hidden px-4 py-3 sm:table-cell">Note</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5">
              @for (f of r.items; track f.id) {
                <tr class="transition hover:bg-white/5">
                  <td class="px-4 py-3 font-medium">
                    <a [routerLink]="['/films', f.id]" class="transition hover:text-fuchsia-300">{{ f.title }}</a>
                  </td>
                  <td class="px-4 py-3 text-slate-300">{{ f.year }}</td>
                  <td class="hidden px-4 py-3 text-slate-400 md:table-cell">{{ f.genres.slice(0, 3).join(', ') }}</td>
                  <td class="hidden px-4 py-3 sm:table-cell">&#9733; {{ f.vote_average | number: '1.1-1' }}</td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      <a [routerLink]="['/admin/films', f.id, 'edit']" class="btn-ghost !px-3 !py-1 text-xs">Modifier</a>
                      <button type="button" class="btn-ghost !px-3 !py-1 text-xs hover:!border-red-400/50 hover:!text-red-300"
                              (click)="toDelete.set(f)">Supprimer</button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-4 py-12 text-center text-slate-400">Aucun film trouv&eacute;</td></tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [page]="currentPage()" [pages]="pages()" (pageChange)="setPage($event)" />
      } @else if (!error()) {
        <div class="glass mt-6 h-72 animate-pulse"></div>
      }
    </section>

    @if (toDelete(); as film) {
      <div class="animate-fade-in fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
           (click)="toDelete.set(null)">
        <div class="glass animate-fade-up w-full max-w-md p-6" role="dialog" aria-modal="true"
             (click)="$event.stopPropagation()">
          <h2 class="text-xl font-bold">Supprimer ce film ?</h2>
          <p class="mt-2 text-sm text-slate-400">
            <strong class="text-white">{{ film.title }}</strong> ({{ film.year }}) sera d&eacute;finitivement
            retir&eacute; de l'index. Cette action est irr&eacute;versible.
          </p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" class="btn-ghost" (click)="toDelete.set(null)">Annuler</button>
            <button type="button" [disabled]="deleting()" (click)="confirmDelete(film)"
                    class="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 font-semibold text-white transition hover:bg-red-500 disabled:opacity-50">
              @if (deleting()) { <app-spinner /> Suppression... } @else { Supprimer }
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminFilms {
  private readonly films = inject(FilmService);
  private readonly toast = inject(ToastService);

  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly query = signal<FilmQuery>({ page: 1, page_size: 10 });
  protected readonly result = signal<FilmPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly toDelete = signal<Film | null>(null);
  protected readonly deleting = signal(false);

  protected readonly currentPage = computed(() => this.query().page ?? 1);
  protected readonly pages = computed(() => {
    const r = this.result();
    return r ? Math.max(1, Math.ceil(r.total / r.page_size)) : 1;
  });

  constructor() {
    this.search.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) =>
        this.query.update((q) => ({ ...q, q: value.trim() || undefined, page: 1 })),
      );

    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((q) =>
          this.films.list(q).pipe(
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
  }

  protected setPage(page: number): void {
    this.query.update((q) => ({ ...q, page }));
  }

  protected confirmDelete(film: Film): void {
    this.deleting.set(true);
    this.films.delete(film.id).subscribe({
      next: () => {
        this.toast.success(`"${film.title}" a \u00e9t\u00e9 supprim\u00e9`);
        this.deleting.set(false);
        this.toDelete.set(null);
        this.query.update((q) => ({ ...q }));
      },
      error: (err: HttpErrorResponse) => {
        this.toast.error(errorMessage(err));
        this.deleting.set(false);
      },
    });
  }
}