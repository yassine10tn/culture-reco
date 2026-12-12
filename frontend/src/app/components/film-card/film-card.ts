import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { FeedbackValue, Film } from '../../models/film.model';
import { TruncatePipe } from '../../pipes/truncate.pipe';
import { posterGradient } from '../../utils/poster';

/** Composant reutilisable : input() pour les donnees, output() pour l'action. */
@Component({
  selector: 'app-film-card',
  imports: [RouterLink, DecimalPipe, TruncatePipe],
  template: `
    <article class="glass card-hover group flex h-full flex-col overflow-hidden">
      <a [routerLink]="['/films', film().id]" class="relative block h-36 overflow-hidden"
         [style.background]="gradient()" [attr.aria-label]="film().title">
        <span class="absolute -right-2 -bottom-6 text-8xl font-black text-white/15 transition duration-500 group-hover:scale-110 group-hover:-rotate-6">
          {{ film().title.charAt(0) }}
        </span>
        <span class="absolute top-3 right-3 rounded-full bg-black/40 px-2.5 py-1 text-xs font-semibold backdrop-blur">
          &#9733; {{ film().vote_average | number: '1.1-1' }}
        </span>
        <span class="absolute bottom-3 left-4 text-sm font-medium text-white/80">{{ film().year }}</span>
      </a>

      <div class="flex flex-1 flex-col p-4">
        <a [routerLink]="['/films', film().id]"
           class="line-clamp-2 font-semibold leading-snug transition hover:text-fuchsia-300">{{ film().title }}</a>

        <div class="mt-2 flex flex-wrap gap-1.5">
          @for (g of film().genres.slice(0, 3); track g) {
            <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">{{ g }}</span>
          }
        </div>

        <p class="mt-3 text-sm leading-relaxed text-slate-400">{{ film().overview | truncate: 110 }}</p>

        <div class="mt-auto flex gap-2 pt-4">
          <button type="button" (click)="rate.emit('like')" [attr.aria-pressed]="feedback() === 'like'"
                  [class]="feedback() === 'like'
                    ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 hover:bg-white/10'"
                  class="flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-sm transition">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-current" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z" /></svg>
            J'aime
          </button>
          <button type="button" (click)="rate.emit('dislike')" [attr.aria-pressed]="feedback() === 'dislike'"
                  [class]="feedback() === 'dislike'
                    ? 'border-red-400/50 bg-red-400/15 text-red-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 hover:bg-white/10'"
                  class="flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-sm transition">
            <svg viewBox="0 0 24 24" class="h-4 w-4 rotate-180 fill-current" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z" /></svg>
            Bof
          </button>
        </div>
      </div>
    </article>
  `,
})
export class FilmCard {
  readonly film = input.required<Film>();
  readonly feedback = input<FeedbackValue | null>(null);
  readonly rate = output<FeedbackValue>();

  protected readonly gradient = computed(() => posterGradient(this.film().id));
}