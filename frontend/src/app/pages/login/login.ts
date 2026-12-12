import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Spinner } from '../../components/spinner/spinner';
import { AuthService } from '../../services/auth.service';
import { errorMessage } from '../../services/http-error';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  template: `
    <div class="glass animate-fade-up mx-auto mt-10 max-w-md p-8 sm:mt-16">
      <div class="mb-6 text-center">
        <span class="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-white" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
        <h1 class="text-2xl font-bold">Bon retour</h1>
        <p class="mt-1 text-sm text-slate-400">Connecte-toi pour retrouver tes recommandations</p>
      </div>

      @if (error()) {
        <p class="alert-error animate-fade-in mb-4">{{ error() }}</p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
        <div>
          <label for="username" class="mb-1.5 block text-sm font-medium text-slate-300">Nom d'utilisateur</label>
          <input id="username" type="text" formControlName="username" autocomplete="username"
                 placeholder="ex : demo" class="field" />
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
                   autocomplete="current-password" placeholder="Ton mot de passe" class="field pr-24" />
            <button type="button" (click)="showPassword.set(!showPassword())"
                    class="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-slate-400 transition hover:text-white">
              {{ showPassword() ? 'Masquer' : 'Afficher' }}
            </button>
          </div>
          @if (password.touched && password.hasError('required')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">Champ obligatoire</p>
          } @else if (password.touched && password.hasError('minlength')) {
            <p class="animate-fade-in mt-1.5 text-xs text-red-400">6 caract&egrave;res minimum</p>
          }
        </div>

        <button type="submit" [disabled]="loading()" class="btn-primary w-full">
          @if (loading()) {
            <app-spinner /> Connexion...
          } @else {
            Se connecter
          }
        </button>
      </form>

      <div class="mt-6 border-t border-white/10 pt-5">
        <p class="mb-2 text-center text-xs tracking-wide text-slate-500 uppercase">Comptes de d&eacute;mo</p>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class="btn-ghost !py-2 text-sm" (click)="fill('demo', 'demo123')">Utiliser demo</button>
          <button type="button" class="btn-ghost !py-2 text-sm" (click)="fill('admin', 'admin123')">Utiliser admin</button>
        </div>
      </div>

      <p class="mt-5 text-center text-sm text-slate-400">
        Pas de compte ?
        <a routerLink="/register" class="font-medium text-fuchsia-400 transition hover:text-fuchsia-300">Inscription</a>
      </p>
    </div>
  `,
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected get username() {
    return this.form.controls.username;
  }

  protected get password() {
    return this.form.controls.password;
  }

  protected fill(username: string, password: string): void {
    this.form.setValue({ username, password });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { username, password } = this.form.getRawValue();

    this.auth.login(username, password).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
        void this.router.navigateByUrl(returnUrl);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 401 ? 'Identifiants incorrects' : errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}