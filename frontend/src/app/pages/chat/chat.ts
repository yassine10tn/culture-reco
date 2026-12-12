import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { RecoCard } from '../../components/reco-card/reco-card';
import { RichText } from '../../components/rich-text/rich-text';
import { Spinner } from '../../components/spinner/spinner';
import { FeedbackValue, RecoFilm, RecoRequest, RecoResponse } from '../../models/film.model';
import { AuthService } from '../../services/auth.service';
import { ChatService } from '../../services/chat.service';
import { FeedbackService } from '../../services/feedback.service';
import { FilmService } from '../../services/film.service';
import { errorMessage } from '../../services/http-error';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-chat',
  imports: [ReactiveFormsModule, RouterLink, RecoCard, RichText, Spinner],
  template: `
    <section class="animate-fade-up grid gap-6 pt-8 lg:grid-cols-[1fr_20rem]">
      <div class="min-w-0">
        <header class="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 class="text-3xl font-extrabold sm:text-4xl">Assistant <span class="text-gradient">IA</span></h1>
            <p class="mt-1 text-slate-400">D&eacute;cris ce que tu as envie de voir, je m'occupe du reste.</p>
          </div>
          @if (chat.messages().length > 0) {
            <button type="button" class="btn-ghost !px-4 !py-2 text-sm" (click)="chat.clear()">Nouvelle conversation</button>
          }
        </header>

        <div class="glass flex h-[72vh] min-h-[30rem] flex-col overflow-hidden">
          <div #scroller class="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">

            @if (chat.messages().length === 0) {
              <div class="animate-fade-up flex h-full flex-col items-center justify-center text-center">
                <span class="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
                  <svg viewBox="0 0 24 24" class="h-8 w-8 fill-white" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" /></svg>
                </span>
                <h2 class="text-xl font-bold">Que veux-tu regarder ce soir ?</h2>
                <p class="mt-1 max-w-md text-sm text-slate-400">
                  Mes suggestions s'adaptent &agrave; tes films aim&eacute;s et non aim&eacute;s. Choisis une id&eacute;e ou &eacute;cris la tienne.
                </p>
                <div class="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
                  @for (s of suggestions; track s) {
                    <button type="button" (click)="useSuggestion(s)"
                            class="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 transition hover:-translate-y-0.5 hover:border-fuchsia-400/40 hover:text-white">
                      {{ s }}
                    </button>
                  }
                </div>
              </div>
            }

            @for (m of chat.messages(); track m.id) {
              @if (m.role === 'user') {
                <div class="animate-fade-up flex justify-end">
                  <div class="max-w-[85%]">
                    <div class="rounded-2xl rounded-tr-sm bg-linear-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm text-white shadow-lg shadow-fuchsia-500/20">
                      {{ m.text }}
                    </div>
                    @if (m.meta) {
                      <p class="mt-1 text-right text-xs text-slate-500">{{ m.meta }}</p>
                    }
                  </div>
                </div>
              } @else {
                <div class="animate-fade-up flex gap-3">
                  <span class="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500">
                    <svg viewBox="0 0 24 24" class="h-4 w-4 fill-white" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" /></svg>
                  </span>

                  <div class="min-w-0 flex-1">
                    @if (m.error) {
                      <p class="alert-error">{{ m.text }}</p>
                    } @else {
                      <div class="rounded-2xl rounded-tl-sm border border-white/10 bg-white/5 p-4 text-sm leading-relaxed text-slate-300">
                        <app-rich-text [text]="m.text" />
                      </div>

                      @if (m.reco; as r) {
                        @if (r.recommendations.length > 0) {
                          <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            @for (f of r.recommendations; track f.id; let i = $index) {
                              <app-reco-card [film]="f" [rank]="i + 1" [ratio]="ratio(r, f)"
                                             [feedback]="ratings().get(f.id) ?? null"
                                             (rate)="rate(f.id, $event)" />
                            }
                          </div>
                        } @else {
                          <p class="mt-2 text-xs text-slate-400">Essaie de retirer un filtre ou de reformuler ta demande.</p>
                        }
                        <p class="mt-2 text-xs" [attr.title]="r.source"
                           [class]="isLlm(r.source) ? 'text-emerald-400' : 'text-amber-400'">
                          {{ isLlm(r.source) ? '\u2728 Explications g\u00e9n\u00e9r\u00e9es par Gemini' : '\u26a0 Mode sans LLM (explication simplifi\u00e9e)' }}
                        </p>
                      }
                    }
                  </div>
                </div>
              }
            }

            @if (chat.loading()) {
              <div class="animate-fade-in flex items-center gap-3">
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500">
                  <svg viewBox="0 0 24 24" class="h-4 w-4 animate-pulse fill-white" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" /></svg>
                </span>
                <div class="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3" aria-label="L'assistant r&eacute;fl&eacute;chit">
                  @for (d of [0, 1, 2]; track d) {
                    <span class="h-2 w-2 animate-bounce rounded-full bg-fuchsia-400" [style.animation-delay.ms]="d * 150"></span>
                  }
                </div>
              </div>
            }
          </div>

          <form [formGroup]="form" (ngSubmit)="send()" class="border-t border-white/10 p-3 sm:p-4">
            <div class="flex items-end gap-3">
              <textarea formControlName="prompt" rows="2" aria-label="Ta demande"
                        placeholder="Ex : a mind-bending sci-fi movie with a twist ending"
                        (keydown.enter)="$event.preventDefault(); send()"
                        class="field resize-none"></textarea>
              <button type="submit" [disabled]="chat.loading()" class="btn-primary h-[3.25rem] shrink-0">
                @if (chat.loading()) { <app-spinner /> } @else { Envoyer }
              </button>
            </div>
            @if (form.controls.prompt.touched && form.controls.prompt.invalid) {
              <p class="animate-fade-in mt-2 text-xs text-red-400">&Eacute;cris au moins 3 caract&egrave;res.</p>
            }
            <p class="mt-2 text-xs text-slate-500">
              Entr&eacute;e pour envoyer, Maj + Entr&eacute;e pour un retour &agrave; la ligne. Le mod&egrave;le comprend mieux l'anglais.
            </p>
          </form>
        </div>
      </div>

      <aside class="space-y-5">
        <div class="glass p-5">
          <h2 class="font-semibold">Filtres</h2>
          <form [formGroup]="filters" class="mt-4 space-y-3">
            <div>
              <label for="f-genre" class="mb-1 block text-xs text-slate-400">Genre</label>
              <select id="f-genre" formControlName="genre" class="field !py-2 text-sm">
                <option value="">Tous les genres</option>
                @for (g of genres(); track g) {
                  <option [value]="g">{{ g }}</option>
                }
              </select>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="f-min" class="mb-1 block text-xs text-slate-400">Ann&eacute;e min</label>
                <input id="f-min" type="number" formControlName="yearMin" placeholder="2000" class="field !py-2 text-sm" />
              </div>
              <div>
                <label for="f-max" class="mb-1 block text-xs text-slate-400">Ann&eacute;e max</label>
                <input id="f-max" type="number" formControlName="yearMax" placeholder="2020" class="field !py-2 text-sm" />
              </div>
            </div>
            <div>
              <label for="f-k" class="mb-1 block text-xs text-slate-400">Nombre de r&eacute;sultats</label>
              <select id="f-k" formControlName="topK" class="field !py-2 text-sm">
                <option [ngValue]="3">3</option>
                <option [ngValue]="5">5</option>
                <option [ngValue]="8">8</option>
              </select>
            </div>
          </form>
        </div>

        <div class="glass p-5">
          <h2 class="font-semibold">Mon profil de go&ucirc;t</h2>
          <p class="mt-1 text-xs text-slate-400">Pris en compte &agrave; chaque nouvelle demande.</p>

          @if (liked().length === 0 && disliked().length === 0) {
            <p class="mt-4 rounded-xl border border-dashed border-white/15 p-3 text-xs text-slate-400">
              Aucune note pour l'instant. Utilise <strong class="text-slate-200">J'aime</strong> / <strong class="text-slate-200">Bof</strong>
              sur les recommandations ou dans le <a routerLink="/films" class="text-fuchsia-400 underline">catalogue</a>.
            </p>
          }

          @if (liked().length > 0) {
            <h3 class="mt-4 text-xs font-semibold tracking-wide text-emerald-400 uppercase">Aim&eacute;s ({{ liked().length }})</h3>
            <div class="mt-2 flex flex-wrap gap-1.5">
              @for (f of liked(); track f.movie_id) {
                <span class="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 py-0.5 pr-1 pl-2.5 text-xs text-emerald-200">
                  {{ f.title }}
                  <button type="button" class="grid h-4 w-4 place-items-center rounded-full hover:bg-white/10" [attr.aria-label]="'Retirer ' + f.title" (click)="remove(f.movie_id)">&times;</button>
                </span>
              }
            </div>
          }

          @if (disliked().length > 0) {
            <h3 class="mt-4 text-xs font-semibold tracking-wide text-red-400 uppercase">Non aim&eacute;s ({{ disliked().length }})</h3>
            <div class="mt-2 flex flex-wrap gap-1.5">
              @for (f of disliked(); track f.movie_id) {
                <span class="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-400/10 py-0.5 pr-1 pl-2.5 text-xs text-red-200">
                  {{ f.title }}
                  <button type="button" class="grid h-4 w-4 place-items-center rounded-full hover:bg-white/10" [attr.aria-label]="'Retirer ' + f.title" (click)="remove(f.movie_id)">&times;</button>
                </span>
              }
            </div>
          }
        </div>
      </aside>
    </section>
  `,
})
export class Chat implements OnInit {
  protected readonly chat = inject(ChatService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  private readonly filmService = inject(FilmService);
  private readonly toast = inject(ToastService);

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  protected readonly genres = signal<string[]>([]);

  protected readonly suggestions: string[] = [
    'A mind-bending sci-fi movie with a twist ending',
    'A feel-good comedy to watch with friends',
    'Movies by Christopher Nolan',
    'A dark psychological thriller',
    'An animated adventure for the whole family',
  ];

  protected readonly form = new FormGroup({
    prompt: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
  });

  protected readonly filters = new FormGroup({
    genre: new FormControl('', { nonNullable: true }),
    yearMin: new FormControl<number | null>(null),
    yearMax: new FormControl<number | null>(null),
    topK: new FormControl(5, { nonNullable: true }),
  });

  protected readonly ratings = computed(
    () => new Map(this.feedback.items().map((f) => [f.movie_id, f.value] as const)),
  );
  protected readonly liked = computed(() => this.feedback.items().filter((f) => f.value === 'like'));
  protected readonly disliked = computed(() => this.feedback.items().filter((f) => f.value === 'dislike'));

  constructor() {
    // effect() justifie : defile la zone de messages vers le bas (manipulation du DOM)
    effect(() => {
      this.chat.messages();
      this.chat.loading();
      const el = this.scroller()?.nativeElement;
      if (el) {
        setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }));
      }
    });
  }

  ngOnInit(): void {
    this.chat.ensureOwner(this.auth.username());
    this.filmService.genres().subscribe({ next: (g) => this.genres.set(g), error: () => undefined });
    this.feedback.load().subscribe({ error: () => undefined });
  }

  protected useSuggestion(text: string): void {
    this.form.controls.prompt.setValue(text);
    this.send();
  }

  protected send(): void {
    const prompt = this.form.controls.prompt;
    const text = prompt.value.trim();
    if (this.chat.loading()) {
      return;
    }
    if (text.length < 3) {
      prompt.markAsTouched();
      return;
    }

    const f = this.filters.getRawValue();
    const request: RecoRequest = {
      query: text,
      top_k: Number(f.topK),
      genres: f.genre ? [f.genre] : undefined,
      year_min: f.yearMin ?? undefined,
      year_max: f.yearMax ?? undefined,
    };

    const parts: string[] = [];
    if (f.genre) parts.push(f.genre);
    if (f.yearMin !== null || f.yearMax !== null) {
      parts.push(`${f.yearMin ?? '...'} - ${f.yearMax ?? '...'}`);
    }

    this.chat.send(request, parts.length > 0 ? parts.join(' \u00b7 ') : undefined);
    prompt.reset('');
  }

  protected rate(movieId: number, value: FeedbackValue): void {
    this.feedback.rate(movieId, value, '/chat');
  }

  protected remove(movieId: number): void {
    this.feedback.remove(movieId).subscribe({
      error: (err: HttpErrorResponse) => this.toast.error(errorMessage(err)),
    });
  }

  protected ratio(reco: RecoResponse, film: RecoFilm): number {
    const max = Math.max(...reco.recommendations.map((r) => r.score));
    return max > 0 ? film.score / max : 0;
  }

  protected isLlm(source: string): boolean {
    return source.startsWith('gemini');
  }
}