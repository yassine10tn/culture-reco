import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminStats } from '../../models/admin.model';
import { TruncatePipe } from '../../pipes/truncate.pipe';
import { AdminService } from '../../services/admin.service';
import { errorMessage } from '../../services/http-error';

interface StatCard {
  label: string;
  value: string;
  hint: string;
}

interface Bar {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  count: number;
  label: string;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [DatePipe, RouterLink, TruncatePipe],
  template: `
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-lg font-semibold">Vue d'ensemble</h2>
      <button type="button" class="btn-ghost !px-4 !py-2 text-sm" [disabled]="loading()" (click)="load()">
        {{ loading() ? 'Chargement...' : 'Actualiser' }}
      </button>
    </div>

    @if (error()) {
      <div class="alert-error animate-fade-in mt-4 flex items-center justify-between gap-4">
        <span>{{ error() }}</span>
        <button type="button" class="btn-ghost !px-4 !py-1.5 text-sm" (click)="load()">R&eacute;essayer</button>
      </div>
    }

    @if (stats(); as s) {
      <div class="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (c of cards(); track c.label; let i = $index) {
          <div class="glass card-hover animate-fade-up p-4" [style.animation-delay.ms]="i * 50">
            <p class="text-xs tracking-wide text-slate-400 uppercase">{{ c.label }}</p>
            <p class="mt-1 text-3xl font-bold">{{ c.value }}</p>
            <p class="mt-1 text-xs text-slate-500">{{ c.hint }}</p>
          </div>
        }
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div class="glass p-5">
          <h3 class="font-semibold">Demandes &agrave; l'assistant par jour</h3>
          <p class="text-xs text-slate-500">14 derniers jours (UTC)</p>
          <svg viewBox="0 0 560 165" class="mt-4 w-full" role="img" aria-label="Demandes par jour">
            <line x1="0" y1="130" x2="560" y2="130" class="stroke-white/15" />
            @for (b of bars(); track b.label) {
              <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="4"
                    class="fill-fuchsia-400/80 transition hover:fill-fuchsia-300" />
              @if (b.count > 0) {
                <text [attr.x]="b.cx" [attr.y]="b.y - 4" text-anchor="middle" font-size="10"
                      class="fill-slate-200">{{ b.count }}</text>
              }
              <text [attr.x]="b.cx" y="150" text-anchor="middle" font-size="9"
                    class="fill-slate-500">{{ b.label }}</text>
            }
          </svg>
        </div>

        <div class="glass p-5">
          <h3 class="font-semibold">Genres des films aim&eacute;s</h3>
          <div class="mt-4 space-y-3">
            @for (g of s.genres_liked; track g.genre) {
              <div>
                <div class="flex justify-between text-xs">
                  <span>{{ g.genre }}</span>
                  <span class="text-slate-400">{{ g.count }}</span>
                </div>
                <div class="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                  <div class="h-full rounded-full bg-linear-to-r from-violet-400 to-fuchsia-400 transition-all duration-700"
                       [style.width.%]="(g.count / maxGenre()) * 100"></div>
                </div>
              </div>
            } @empty {
              <p class="text-sm text-slate-400">Aucune note pour l'instant.</p>
            }
          </div>
        </div>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
        <div class="glass p-5">
          <h3 class="font-semibold">Films les plus aim&eacute;s</h3>
          <ol class="mt-4 space-y-3">
            @for (f of s.top_liked; track f.movie_id; let i = $index) {
              <li class="flex items-center gap-3">
                <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold">{{ i + 1 }}</span>
                <a [routerLink]="['/films', f.movie_id]" class="min-w-0 flex-1 truncate transition hover:text-fuchsia-300">
                  {{ f.title }} <span class="text-slate-500">({{ f.year }})</span>
                </a>
                <span class="text-sm text-emerald-300">{{ f.likes }} j'aime</span>
              </li>
            } @empty {
              <li class="text-sm text-slate-400">Aucun film aim&eacute; pour l'instant.</li>
            }
          </ol>
        </div>

        <div class="glass overflow-x-auto p-5">
          <h3 class="font-semibold">Derni&egrave;res demandes</h3>
          <table class="mt-4 w-full text-left text-sm">
            <thead class="text-xs tracking-wide text-slate-400 uppercase">
              <tr>
                <th class="pb-2 pr-3">Date</th>
                <th class="pb-2 pr-3">Utilisateur</th>
                <th class="pb-2 pr-3">Demande</th>
                <th class="pb-2 pr-3">Source</th>
                <th class="pb-2 text-right">Latence</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5">
              @for (r of s.recent_queries; track r.id) {
                <tr>
                  <td class="py-2 pr-3 whitespace-nowrap text-slate-400">{{ r.created_at | date: 'dd/MM HH:mm' }}</td>
                  <td class="py-2 pr-3">{{ r.username ?? '(supprim\u00e9)' }}</td>
                  <td class="py-2 pr-3" [attr.title]="r.query">
                    {{ r.query | truncate: 48 }}
                    @if (r.filters) {
                      <span class="block text-xs text-slate-500">{{ r.filters }}</span>
                    }
                  </td>
                  <td class="py-2 pr-3">
                    <span class="rounded-full px-2 py-0.5 text-xs"
                          [class]="r.source === 'gemini' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300'">
                      {{ r.source === 'gemini' ? 'Gemini' : 'Sans LLM' }}
                    </span>
                  </td>
                  <td class="py-2 text-right text-slate-300">{{ r.latency_ms }} ms</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="py-6 text-center text-slate-400">Aucune demande enregistr&eacute;e pour l'instant.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    } @else if (!error()) {
      <div class="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        @for (i of skeletons; track i) {
          <div class="glass h-28 animate-pulse"></div>
        }
      </div>
      <div class="glass mt-6 h-64 animate-pulse"></div>
    }
  `,
})
export class AdminDashboard implements OnInit {
  private readonly admin = inject(AdminService);

  protected readonly skeletons = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly stats = signal<AdminStats | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly cards = computed<StatCard[]>(() => {
    const s = this.stats();
    if (!s) {
      return [];
    }
    return [
      { label: 'Utilisateurs', value: String(s.users_total), hint: `${s.users_active} actifs \u00b7 ${s.admins} admin` },
      { label: 'Nouveaux (7 j)', value: String(s.new_users_7d), hint: 'inscriptions r\u00e9centes' },
      { label: 'Films index\u00e9s', value: String(s.films_total), hint: 'dans ChromaDB' },
      { label: 'Notes', value: String(s.likes_total + s.dislikes_total), hint: `${s.likes_total} j'aime \u00b7 ${s.dislikes_total} bof` },
      { label: 'Demandes IA', value: String(s.recos_total), hint: `${s.recos_7d} sur 7 jours` },
      { label: 'Latence moyenne', value: s.avg_latency_ms === null ? '\u2014' : `${Math.round(s.avg_latency_ms)} ms`, hint: 'recommandation + explication' },
      { label: 'Part du LLM', value: s.llm_rate === null ? '\u2014' : `${Math.round(s.llm_rate * 100)} %`, hint: 'le reste : mode sans LLM' },
    ];
  });

  protected readonly maxGenre = computed(() =>
    Math.max(1, ...(this.stats()?.genres_liked ?? []).map((g) => g.count)),
  );

  protected readonly bars = computed<Bar[]>(() => {
    const days = this.stats()?.recos_per_day ?? [];
    const max = Math.max(1, ...days.map((d) => d.count));
    const slot = 560 / Math.max(days.length, 1);
    return days.map((d, i) => {
      const h = Math.round((d.count / max) * 105);
      return {
        x: i * slot + slot * 0.15,
        w: slot * 0.7,
        y: 130 - h,
        h,
        cx: i * slot + slot / 2,
        count: d.count,
        label: `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`,
      };
    });
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.admin.stats().subscribe({
      next: (s) => {
        this.stats.set(s);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
