import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, WritableSignal, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { FilmService } from '../../services/film.service';

type ApiStatus = 'loading' | 'ok' | 'error';

interface Feature {
  title: string;
  text: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, DecimalPipe],
  template: `
    <section class="relative pt-12 pb-10 text-center sm:pt-24">
      <div class="animate-fade-in mx-auto mb-8 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-slate-300 backdrop-blur">
        <span class="relative flex h-2 w-2">
          <span class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" [class]="dot()"></span>
          <span class="relative inline-flex h-2 w-2 rounded-full" [class]="dot()"></span>
        </span>
        {{ statusText() }}
      </div>

      <h1 class="animate-fade-up mx-auto max-w-4xl text-5xl font-extrabold tracking-tight sm:text-7xl"
          style="animation-delay: 80ms">
        Trouve le film qui
        <span class="block min-h-[1.2em] pb-2">
          @for (w of [word()]; track w) {
            <span class="text-gradient animate-fade-up inline-block">{{ w }}</span>
          }
        </span>
      </h1>

      <p class="animate-fade-up mx-auto mt-4 max-w-2xl text-lg text-slate-400" style="animation-delay: 180ms">
        Un assistant de recommandation qui comprend tes go&ucirc;ts : recherche s&eacute;mantique,
        profil dynamique et explications g&eacute;n&eacute;r&eacute;es par IA.
      </p>

      <div class="animate-fade-up mt-9 flex flex-wrap items-center justify-center gap-3" style="animation-delay: 280ms">
        @if (auth.isLoggedIn()) {
          <a routerLink="/chat" class="btn-primary">Parler &agrave; l'assistant</a>
          <a routerLink="/films" class="btn-ghost">Explorer les films</a>
        } @else {
          <a routerLink="/register" class="btn-primary">Commencer gratuitement</a>
          <a routerLink="/login" class="btn-ghost">Se connecter</a>
          <a routerLink="/films" class="btn-ghost">Voir le catalogue</a>
        }
      </div>

      @if (api() === 'error') {
        <p class="alert-error animate-fade-in mx-auto mt-8 max-w-md">
          API injoignable : lance uvicorn sur le port 8000.
        </p>
      }
    </section>

    <section class="animate-fade-up mx-auto grid max-w-3xl grid-cols-3 gap-4" style="animation-delay: 380ms">
      <div class="glass p-5 text-center">
        <p class="text-3xl font-bold sm:text-4xl">{{ filmCount() | number }}</p>
        <p class="mt-1 text-xs tracking-wide text-slate-400 uppercase">Films index&eacute;s</p>
      </div>
      <div class="glass p-5 text-center">
        <p class="text-3xl font-bold sm:text-4xl">{{ genreCount() | number }}</p>
        <p class="mt-1 text-xs tracking-wide text-slate-400 uppercase">Genres</p>
      </div>
      <div class="glass p-5 text-center">
        <p class="text-3xl font-bold sm:text-4xl">384</p>
        <p class="mt-1 text-xs tracking-wide text-slate-400 uppercase">Dimensions</p>
      </div>
    </section>

    @if (genres().length > 0) {
      <section class="animate-fade-in mt-12 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <div class="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
          @for (g of marquee(); track $index) {
            <span class="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-slate-300 transition hover:border-fuchsia-400/40 hover:text-white">
              {{ g }}
            </span>
          }
        </div>
      </section>
    }

    <section class="mt-16 grid gap-5 md:grid-cols-3">
      @for (f of features; track f.title; let i = $index) {
        <article class="glass card-hover animate-fade-up p-6" [style.animation-delay.ms]="450 + i * 120">
          <span class="text-gradient text-sm font-bold tracking-widest">0{{ i + 1 }}</span>
          <h3 class="mt-3 text-lg font-semibold">{{ f.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ f.text }}</p>
        </article>
      }
    </section>
  `,
})
export class Home implements OnInit {
  private readonly films = inject(FilmService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly api = signal<ApiStatus>('loading');
  protected readonly filmCount = signal(0);
  protected readonly genreCount = signal(0);
  protected readonly genres = signal<string[]>([]);
  protected readonly marquee = computed(() => [...this.genres(), ...this.genres()]);

  private readonly words = ['te ressemble', 'te fait vibrer', 'te surprend', 'te transporte'];
  protected readonly word = signal(this.words[0]);

  protected readonly dot = computed(() =>
    this.api() === 'error' ? 'bg-red-400' : this.api() === 'ok' ? 'bg-emerald-400' : 'bg-amber-400',
  );
  protected readonly statusText = computed(() =>
    this.api() === 'error'
      ? 'API hors ligne'
      : this.api() === 'ok'
        ? 'API connect\u00e9e \u00b7 RAG + LLM'
        : 'Connexion \u00e0 l\u2019API...',
  );

  protected readonly features: Feature[] = [
    {
      title: 'Recherche s\u00e9mantique',
      text: "D\u00e9cris une ambiance, un th\u00e8me ou un r\u00e9alisateur : les embeddings retrouvent les films qui correspondent, m\u00eame sans les m\u00eames mots.",
    },
    {
      title: 'Profil dynamique',
      text: "Chaque like ou dislike affine ton vecteur de go\u00fbt. Les recommandations \u00e9voluent avec toi.",
    },
    {
      title: 'Explications par IA',
      text: "Un LLM explique pourquoi chaque film te correspond, en s'appuyant uniquement sur les donn\u00e9es du corpus.",
    },
  ];

  ngOnInit(): void {
    forkJoin({ page: this.films.list({ page_size: 1 }), genres: this.films.genres() }).subscribe({
      next: ({ page, genres }) => {
        this.api.set('ok');
        this.genres.set(genres);
        this.countUp(page.total, this.filmCount);
        this.countUp(genres.length, this.genreCount, 900);
      },
      error: () => this.api.set('error'),
    });

    let i = 0;
    const timer = setInterval(() => {
      i = (i + 1) % this.words.length;
      this.word.set(this.words[i]);
    }, 2600);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  /** Animation de comptage (easing cubique). */
  private countUp(target: number, out: WritableSignal<number>, duration = 1400): void {
    const start = performance.now();
    const step = (now: number): void => {
      const p = Math.min((now - start) / duration, 1);
      out.set(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }
}