import { UpperCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, UpperCasePipe],
  host: { '(window:scroll)': 'onScroll()' },
  template: `
    <header
      class="sticky top-0 z-50 border-b transition-all duration-300"
      [class]="scrolled()
        ? 'border-white/10 bg-slate-950/80 shadow-lg shadow-black/20 backdrop-blur-xl'
        : 'border-transparent bg-transparent'">
      <div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <a routerLink="/" class="group flex items-center gap-2.5 text-lg font-bold tracking-tight"
           (click)="open.set(false)">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30 transition duration-300 group-hover:rotate-6 group-hover:scale-110">
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-white" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <span>Culture<span class="text-gradient">Reco</span></span>
        </a>

        <nav class="ml-6 hidden flex-1 items-center gap-7 md:flex">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link">Accueil</a>
          <a routerLink="/films" routerLinkActive="active" class="nav-link">Films</a>
          @if (auth.isLoggedIn()) {
            <a routerLink="/chat" routerLinkActive="active" class="nav-link">Assistant IA</a>
          }
          @if (auth.isLoggedIn()) {
            <a routerLink="/profile" routerLinkActive="active" class="nav-link">Profil</a>
          }
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active" class="nav-link">Admin</a>
          }
        </nav>
        <div class="flex-1 md:hidden"></div>

        <div class="hidden items-center gap-3 md:flex">
          @if (auth.isLoggedIn()) {
            <div class="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1 pr-3 pl-1">
              <span class="grid h-7 w-7 place-items-center rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500 text-xs font-bold">
                {{ auth.username().charAt(0) | uppercase }}
              </span>
              <span class="text-sm text-slate-200">{{ auth.username() }}</span>
              <span class="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-300 uppercase">
                {{ auth.role() }}
              </span>
            </div>
            <button type="button" (click)="auth.logout()" class="btn-ghost !px-4 !py-1.5 text-sm hover:!border-red-400/50 hover:!text-red-300">
              D&eacute;connexion
            </button>
          } @else {
            <a routerLink="/login" class="nav-link">Connexion</a>
            <a routerLink="/register" class="btn-primary !px-4 !py-1.5 text-sm">Inscription</a>
          }
        </div>

        <button type="button" aria-label="Menu"
                class="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/5 md:hidden"
                (click)="open.set(!open())">
          <svg viewBox="0 0 24 24" class="h-5 w-5 stroke-white" fill="none" stroke-width="2" stroke-linecap="round">
            @if (open()) {
              <path d="M6 6l12 12M18 6L6 18" />
            } @else {
              <path d="M4 7h16M4 12h16M4 17h16" />
            }
          </svg>
        </button>
      </div>

      @if (open()) {
        <div class="animate-fade-in border-t border-white/10 bg-slate-950/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <nav class="flex flex-col gap-4">
            <a routerLink="/" class="nav-link w-fit" (click)="open.set(false)">Accueil</a>
            <a routerLink="/films" class="nav-link w-fit" (click)="open.set(false)">Films</a>
            @if (auth.isLoggedIn()) {
              <a routerLink="/chat" class="nav-link w-fit" (click)="open.set(false)">Assistant IA</a>
            }
            @if (auth.isLoggedIn()) {
              <a routerLink="/profile" class="nav-link w-fit" (click)="open.set(false)">Profil</a>
            }
            @if (auth.isAdmin()) {
              <a routerLink="/admin" class="nav-link w-fit" (click)="open.set(false)">Admin</a>
            }
            @if (auth.isLoggedIn()) {
              <button type="button" class="btn-ghost w-fit" (click)="open.set(false); auth.logout()">D&eacute;connexion</button>
            } @else {
              <div class="flex gap-3">
                <a routerLink="/login" class="btn-ghost" (click)="open.set(false)">Connexion</a>
                <a routerLink="/register" class="btn-primary" (click)="open.set(false)">Inscription</a>
              </div>
            }
          </nav>
        </div>
      }
    </header>
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly open = signal(false);
  protected readonly scrolled = signal(false);

  onScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }
}