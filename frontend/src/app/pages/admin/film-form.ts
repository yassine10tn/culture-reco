import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Spinner } from '../../components/spinner/spinner';
import { FilmInput } from '../../models/film.model';
import { FilmService } from '../../services/film.service';
import { errorMessage } from '../../services/http-error';
import { ToastService } from '../../services/toast.service';
import { atLeastOneItem } from '../../validators/csv-list.validator';

const splitList = (value: string): string[] =>
  value.split(',').map((s) => s.trim()).filter((s) => s.length > 0);

@Component({
  selector: 'app-film-form',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  template: `
    <div class="animate-fade-up mx-auto max-w-3xl pt-8">
      <a routerLink="/admin/films" class="nav-link inline-block">&larr; Retour &agrave; la gestion</a>

      <div class="glass mt-4 p-6 sm:p-8">
        <h1 class="text-2xl font-bold">{{ editing() ? 'Modifier le film' : 'Nouveau film' }}</h1>
        <p class="mt-1 text-sm text-slate-400">
          L'embedding du film est recalcul&eacute; automatiquement &agrave; l'enregistrement.
        </p>

        @if (error()) {
          <p class="alert-error animate-fade-in mt-4">{{ error() }}</p>
        }

        @if (loading()) {
          <div class="mt-6 h-64 animate-pulse rounded-xl bg-white/5"></div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label for="title" class="mb-1.5 block text-sm font-medium text-slate-300">Titre *</label>
              <input id="title" type="text" formControlName="title" class="field" />
              @if (showError(form.controls.title)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.title) }}</p>
              }
            </div>

            <div>
              <label for="year" class="mb-1.5 block text-sm font-medium text-slate-300">Ann&eacute;e *</label>
              <input id="year" type="number" formControlName="year" class="field" />
              @if (showError(form.controls.year)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.year) }} (1888 &agrave; 2100)</p>
              }
            </div>

            <div>
              <label for="vote" class="mb-1.5 block text-sm font-medium text-slate-300">Note (0 &agrave; 10)</label>
              <input id="vote" type="number" step="0.1" formControlName="vote_average" class="field" />
              @if (showError(form.controls.vote_average)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.vote_average) }}</p>
              }
            </div>

            <div>
              <label for="director" class="mb-1.5 block text-sm font-medium text-slate-300">R&eacute;alisateur</label>
              <input id="director" type="text" formControlName="director" class="field" />
            </div>

            <div>
              <label for="language" class="mb-1.5 block text-sm font-medium text-slate-300">Langue (code)</label>
              <input id="language" type="text" formControlName="language" placeholder="en, fr, ja..." class="field" />
              @if (showError(form.controls.language)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.language) }} (2 ou 3 lettres minuscules)</p>
              }
            </div>

            <div class="sm:col-span-2">
              <label for="genres" class="mb-1.5 block text-sm font-medium text-slate-300">Genres * <span class="font-normal text-slate-500">(s&eacute;par&eacute;s par des virgules)</span></label>
              <input id="genres" type="text" formControlName="genres" placeholder="Action, Drama" class="field" />
              @if (showError(form.controls.genres)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.genres) }}</p>
              }
            </div>

            <div>
              <label for="countries" class="mb-1.5 block text-sm font-medium text-slate-300">Pays</label>
              <input id="countries" type="text" formControlName="countries" placeholder="France, Tunisia" class="field" />
            </div>

            <div>
              <label for="cast" class="mb-1.5 block text-sm font-medium text-slate-300">Casting</label>
              <input id="cast" type="text" formControlName="cast" class="field" />
            </div>

            <div class="sm:col-span-2">
              <label for="keywords" class="mb-1.5 block text-sm font-medium text-slate-300">Mots-cl&eacute;s</label>
              <input id="keywords" type="text" formControlName="keywords" class="field" />
            </div>

            <div class="sm:col-span-2">
              <label for="overview" class="mb-1.5 block text-sm font-medium text-slate-300">Synopsis * <span class="font-normal text-slate-500">(10 caract&egrave;res minimum)</span></label>
              <textarea id="overview" rows="5" formControlName="overview" class="field"></textarea>
              @if (showError(form.controls.overview)) {
                <p class="mt-1.5 text-xs text-red-400">{{ message(form.controls.overview) }}</p>
              }
            </div>

            <div class="flex justify-end gap-3 sm:col-span-2">
              <a routerLink="/admin/films" class="btn-ghost">Annuler</a>
              <button type="submit" [disabled]="saving()" class="btn-primary">
                @if (saving()) { <app-spinner /> Enregistrement... } @else { Enregistrer }
              </button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
})
export class FilmForm implements OnInit {
  /** Present uniquement sur /admin/films/:id/edit */
  readonly id = input<string>();

  private readonly films = inject(FilmService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly editing = computed(() => this.id() !== undefined);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    year: new FormControl<number | null>(null, [Validators.required, Validators.min(1888), Validators.max(2100)]),
    vote_average: new FormControl<number | null>(0, [Validators.min(0), Validators.max(10)]),
    director: new FormControl('', { nonNullable: true }),
    language: new FormControl('en', { nonNullable: true, validators: [Validators.pattern(/^[a-z]{2,3}$/)] }),
    genres: new FormControl('', { nonNullable: true, validators: [atLeastOneItem] }),
    countries: new FormControl('', { nonNullable: true }),
    cast: new FormControl('', { nonNullable: true }),
    keywords: new FormControl('', { nonNullable: true }),
    overview: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10)] }),
  });

  ngOnInit(): void {
    const rawId = this.id();
    if (rawId === undefined) {
      return;
    }
    this.loading.set(true);
    this.films.get(Number(rawId)).subscribe({
      next: (f) => {
        this.form.patchValue({
          title: f.title,
          year: f.year,
          vote_average: f.vote_average,
          director: f.director,
          language: f.language,
          genres: f.genres.join(', '),
          countries: f.countries.join(', '),
          cast: f.cast.join(', '),
          keywords: f.keywords.join(', '),
          overview: f.overview,
        });
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'Film introuvable' : errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected showError(control: AbstractControl): boolean {
    return control.touched && control.invalid;
  }

  protected message(control: AbstractControl): string {
    if (control.hasError('required')) return 'Champ obligatoire';
    if (control.hasError('minlength')) return 'Texte trop court';
    if (control.hasError('min') || control.hasError('max')) return 'Valeur hors limites';
    if (control.hasError('pattern')) return 'Format invalide';
    if (control.hasError('emptyList')) return 'Au moins un \u00e9l\u00e9ment';
    return 'Valeur invalide';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    const payload: FilmInput = {
      title: v.title.trim(),
      overview: v.overview.trim(),
      year: Number(v.year),
      genres: splitList(v.genres),
      countries: splitList(v.countries),
      cast: splitList(v.cast),
      keywords: splitList(v.keywords),
      director: v.director.trim(),
      language: v.language || 'en',
      vote_average: v.vote_average ?? 0,
    };

    const rawId = this.id();
    const request =
      rawId !== undefined ? this.films.update(Number(rawId), payload) : this.films.create(payload);

    request.subscribe({
      next: (film) => {
        this.toast.success(rawId !== undefined ? `"${film.title}" modifi\u00e9` : `"${film.title}" ajout\u00e9 au catalogue`);
        void this.router.navigate(['/admin/films']);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(errorMessage(err));
        this.saving.set(false);
      },
    });
  }
}