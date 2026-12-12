import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { Spinner } from '../../components/spinner/spinner';
import { AuthService } from '../../services/auth.service';
import { errorMessage } from '../../services/http-error';
import { passwordsMatch } from '../../validators/password-match.validator';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  template: `
    <div class="glass animate-fade-up mx-auto mt-8 max-w-md p-8 sm:mt-12">
      <div class="mb-6 text-center">
        <span class="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-white" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
        <h1 class="text-2xl font-bold">Cr&eacute;er un compte</h1>
        <p class="mt-1 text-sm text-slate-400">Rejoins Culture Reco en quelques secondes</p>
      </div>

      @if (error()) {
        <p class="alert-error animate-fade-in mb-4">{{ error() }}</p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
        <div>
          <label for="username" class="mb-1.5 block text-sm font-medium text-slate-300">Nom d'utilisateur</label>
          <input id="username" type="text" formControlName="username" autocomplete="username"
                 placeholder="3 caract&egrave;res minimum" class="field" />
          @if (username.touched && username.hasError('required')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">Champ obligatoire</p>
          } @else if (username.touched && username.hasError('minlength')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">3 caract&egrave;res minimum</p>
          }
        </div>

        <div>
          <label for="password" class="mb-1.5 block text-sm font-medium text-slate-300">Mot de passe</label>
          <div class="relative">
            <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password"
                   autocomplete="new-password" placeholder="6 caract&egrave;res minimum" class="field pr-24" />
            <button type="button" (click)="showPassword.set(!showPassword())"
                    class="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-slate-400 transition hover:text-white">
              {{ showPassword() ? 'Masquer' : 'Afficher' }}
            </button>
          </div>
          @if (pwd().length > 0) {
            <div class="animate-fade-in mt-2">
              <div class="flex gap-1.5">
                @for (i of [0, 1, 2, 3]; track i) {
                  <span class="h-1.5 flex-1 rounded-full transition-all duration-500"
                        [class]="i < strength() ? barColor() : 'bg-white/10'"></span>
                }
              </div>
              <p class="mt-1 text-xs text-slate-400">Force : {{ strengthLabel() }}</p>
            </div>
          }
          @if (password.touched && password.hasError('required')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">Champ obligatoire</p>
          } @else if (password.touched && password.hasError('minlength')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">6 caract&egrave;res minimum</p>
          }
        </div>

        <div>
          <label for="confirm" class="mb-1.5 block text-sm font-medium text-slate-300">Confirmer le mot de passe</label>
          <input id="confirm" [type]="showPassword() ? 'text' : 'password'" formControlName="confirm"
                 autocomplete="new-password" placeholder="Retape ton mot de passe" class="field" />
          @if (confirm.touched && form.hasError('passwordsMismatch')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">Les mots de passe ne sont pas identiques</p>
          }
        </div>

        <button type="submit" [disabled]="loading()" class="btn-primary w-full">
          @if (loading()) {
            <app-spinner /> Cr&eacute;ation...
          } @else {
            Cr&eacute;er mon compte
          }
        </button>
      </form>

      <p class="mt-5 text-center text-sm text-slate-400">
        D&eacute;j&agrave; inscrit ?
        <a routerLink="/login" class="font-medium text-fuchsia-400 transition hover:text-fuchsia-300">Connexion</a>
      </p>
    </div>
  `,
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
      confirm: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  /** Valeur du mot de passe en signal (pour la jauge de force). */
  protected readonly pwd = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  protected readonly strength = computed(() => {
    const v = this.pwd();
    let score = 0;
    if (v.length >= 6) score++;
    if (v.length >= 10) score++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
    if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) score++;
    return score;
  });
  protected readonly strengthLabel = computed(
    () => ['Tr\u00e8s faible', 'Faible', 'Moyen', 'Bon', 'Excellent'][this.strength()],
  );
  protected readonly barColor = computed(
    () => ['bg-red-500', 'bg-red-500', 'bg-amber-400', 'bg-lime-400', 'bg-emerald-400'][this.strength()],
  );

  protected get username() {
    return this.form.controls.username;
  }

  protected get password() {
    return this.form.controls.password;
  }

  protected get confirm() {
    return this.form.controls.confirm;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { username, password } = this.form.getRawValue();

    this.auth
      .register({ username, password })
      .pipe(switchMap(() => this.auth.login(username, password)))
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: (err: HttpErrorResponse) => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
  }
}