import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { FeedbackValue, RecoFilm } from '../../models/film.model';
import { posterGradient } from '../../utils/poster';

/** Carte compacte d'une recommandation (input() / output()). */
@Component({
  selector: 'app-reco-card',
  imports: [RouterLink, DecimalPipe],
  template: `
    <article class="glass card-hover flex h-full flex-col overflow-hidden">
      <a [routerLink]="['/films', film().id]" class="relative block h-20 overflow-hidden"
         [style.background]="gradient()" [attr.aria-label]="film().title">
        <span class="absolute top-2 left-2 grid h-7 w-7 place-items-center rounded-full bg-black/40 text-xs font-bold backdrop-blur">{{ rank() }}</span>
        <span class="absolute top-2 right-2 rounded-full bg-black/40 px-2 py-0.5 text-xs font-semibold backdrop-blur">&#9733; {{ film().vote_average | number: '1.1-1' }}</span>
        <span class="absolute bottom-2 left-3 text-xs font-medium text-white/80">{{ film().year }}</span>
      </a>

      <div class="flex flex-1 flex-col p-3">
        <a [routerLink]="['/films', film().id]" class="line-clamp-2 text-sm leading-snug font-semibold transition hover:text-fuchsia-300">{{ film().title }}</a>
        <p class="mt-0.5 truncate text-xs text-slate-400">{{ film().genres.slice(0, 2).join(', ') }}</p>

        <div class="mt-3">
          <div class="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div class="h-full rounded-full bg-linear-to-r from-violet-400 to-fuchsia-400 transition-all duration-700"
                 [style.width.%]="ratio() * 100"></div>
          </div>
          <p class="mt-1 text-[10px] tracking-wide text-slate-500 uppercase">Pertinence {{ film().score | number: '1.2-2' }}</p>
        </div>

        <div class="mt-auto flex gap-2 pt-3">
          <button type="button" (click)="rate.emit('like')" [attr.aria-pressed]="feedback() === 'like'"
                  [class]="feedback() === 'like'
                    ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 hover:bg-white/10'"
                  class="flex-1 rounded-lg border py-1 text-xs transition">J'aime</button>
          <button type="button" (click)="rate.emit('dislike')" [attr.aria-pressed]="feedback() === 'dislike'"
                  [class]="feedback() === 'dislike'
                    ? 'border-red-400/50 bg-red-400/15 text-red-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 hover:bg-white/10'"
                  class="flex-1 rounded-lg border py-1 text-xs transition">Bof</button>
        </div>
      </div>
    </article>
  `,
})
export class RecoCard {
  readonly film = input.required<RecoFilm>();
  readonly rank = input.required<number>();
  /** Pertinence relative (0 a 1) par rapport au meilleur resultat. */
  readonly ratio = input(0);
  readonly feedback = input<FeedbackValue | null>(null);
  readonly rate = output<FeedbackValue>();

  protected readonly gradient = computed(() => posterGradient(this.film().id));
}