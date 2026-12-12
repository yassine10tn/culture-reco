import { HttpErrorResponse } from '@angular/common/http';
import { TitleCasePipe, UpperCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';

import { User } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { errorMessage } from '../../services/http-error';

@Component({
  selector: 'app-profile',
  imports: [UpperCasePipe, TitleCasePipe],
  template: `
    <div class="animate-fade-up mx-auto mt-10 max-w-lg">
      <div class="glass overflow-hidden">
        <div class="h-28 animate-gradient bg-linear-to-r from-violet-600 via-fuchsia-600 to-amber-500 bg-[length:200%_auto]"></div>

        <div class="px-8 pb-8">
          @if (loading()) {
            <div class="-mt-12 mb-5 h-24 w-24 animate-pulse rounded-full border-4 border-slate-950 bg-white/10"></div>
            <div class="space-y-3">
              <div class="h-5 w-40 animate-pulse rounded bg-white/10"></div>
              <div class="h-4 w-24 animate-pulse rounded bg-white/10"></div>
              <div class="h-4 w-full animate-pulse rounded bg-white/10"></div>
            </div>
          } @else if (error()) {
            <p class="alert-error mt-6">{{ error() }}</p>
          } @else if (user(); as u) {
            <div class="-mt-12 mb-5 grid h-24 w-24 place-items-center rounded-full border-4 border-slate-950 bg-linear-to-br from-violet-500 to-fuchsia-500 text-4xl font-bold shadow-xl shadow-fuchsia-500/30">
              {{ u.username.charAt(0) | uppercase }}
            </div>

            <div class="flex items-center gap-3">
              <h1 class="text-2xl font-bold">{{ u.username }}</h1>
              @if (u.role === 'admin') {
                <span class="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-xs font-semibold text-amber-300">{{ u.role | titlecase }}</span>
              } @else {
                <span class="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-0.5 text-xs font-semibold text-violet-300">{{ u.role | titlecase }}</span>
              }
            </div>

            <dl class="mt-6 divide-y divide-white/10 text-sm">
              <div class="flex justify-between py-3"><dt class="text-slate-400">Identifiant</dt><dd class="font-medium">#{{ u.id }}</dd></div>
              <div class="flex justify-between py-3"><dt class="text-slate-400">Nom d'utilisateur</dt><dd class="font-medium">{{ u.username }}</dd></div>
              <div class="flex justify-between py-3"><dt class="text-slate-400">R&ocirc;le</dt><dd class="font-medium">{{ u.role }}</dd></div>
            </dl>
          }
        </div>
      </div>
    </div>
  `,
})
export class Profile implements OnInit {
  private readonly auth = inject(AuthService);

  protected readonly user = signal<User | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.me().subscribe({
      next: (u) => {
        this.user.set(u);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}