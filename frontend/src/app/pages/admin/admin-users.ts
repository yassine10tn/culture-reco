import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable, catchError, debounceTime, of, switchMap, tap } from 'rxjs';

import { Pagination } from '../../components/pagination/pagination';
import { Spinner } from '../../components/spinner/spinner';
import { AccountStatus, AdminUser, AdminUserPage, AdminUserQuery, PasswordReset } from '../../models/admin.model';
import { Role } from '../../models/user.model';
import { AdminService } from '../../services/admin.service';
import { AuthService } from '../../services/auth.service';
import { errorMessage } from '../../services/http-error';
import { ToastService } from '../../services/toast.service';

type ConfirmKind = 'delete' | 'toggle' | 'role' | 'reset';

interface Pending {
  kind: ConfirmKind;
  user: AdminUser;
}

@Component({
  selector: 'app-admin-users',
  imports: [ReactiveFormsModule, DatePipe, Pagination, Spinner],
  template: `
    <form [formGroup]="form" class="glass grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
      <input type="search" formControlName="q" placeholder="Rechercher un nom d'utilisateur..." aria-label="Recherche" class="field" />
      <select formControlName="role" aria-label="R&ocirc;le" class="field">
        <option value="">Tous les r&ocirc;les</option>
        <option value="admin">Administrateurs</option>
        <option value="user">Utilisateurs</option>
      </select>
      <select formControlName="status" aria-label="Statut" class="field">
        <option value="">Tous les statuts</option>
        <option value="active">Actifs</option>
        <option value="inactive">D&eacute;sactiv&eacute;s</option>
      </select>
      <button type="button" class="btn-ghost" (click)="reset()">R&eacute;initialiser</button>
    </form>

    @if (error()) {
      <div class="alert-error animate-fade-in mt-4 flex items-center justify-between gap-4">
        <span>{{ error() }}</span>
        <button type="button" class="btn-ghost !px-4 !py-1.5 text-sm" (click)="reload()">R&eacute;essayer</button>
      </div>
    }

    @if (result(); as r) {
      <p class="mt-4 text-sm text-slate-400">
        <strong class="text-white">{{ r.total }}</strong> utilisateur{{ r.total > 1 ? 's' : '' }}
      </p>

      <div class="glass mt-3 overflow-x-auto transition-opacity duration-300" [class.opacity-50]="loading()">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
            <tr>
              <th class="px-4 py-3">Utilisateur</th>
              <th class="px-4 py-3">R&ocirc;le</th>
              <th class="px-4 py-3">Statut</th>
              <th class="hidden px-4 py-3 lg:table-cell">Inscrit le</th>
              <th class="hidden px-4 py-3 lg:table-cell">Derni&egrave;re connexion</th>
              <th class="hidden px-4 py-3 md:table-cell">Activit&eacute;</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            @for (u of r.items; track u.id) {
              <tr class="transition hover:bg-white/5">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500 text-xs font-bold">
                      {{ u.username.charAt(0).toUpperCase() }}
                    </span>
                    <span class="font-medium">{{ u.username }}</span>
                    @if (isSelf(u)) {
                      <span class="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">toi</span>
                    }
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span class="rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                        [class]="u.role === 'admin'
                          ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                          : 'border-violet-400/30 bg-violet-400/10 text-violet-300'">
                    {{ u.role }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        [class]="u.is_active ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-400/15 text-red-300'">
                    {{ u.is_active ? 'Actif' : 'D\u00e9sactiv\u00e9' }}
                  </span>
                </td>
                <td class="hidden px-4 py-3 text-slate-400 lg:table-cell">{{ u.created_at ? (u.created_at | date: 'dd/MM/yyyy') : '\u2014' }}</td>
                <td class="hidden px-4 py-3 text-slate-400 lg:table-cell">{{ u.last_login_at ? (u.last_login_at | date: 'dd/MM/yyyy HH:mm') : 'Jamais' }}</td>
                <td class="hidden px-4 py-3 text-xs text-slate-400 md:table-cell">
                  {{ u.likes }} j'aime &middot; {{ u.dislikes }} bof &middot; {{ u.recos }} demandes
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap justify-end gap-1.5">
                    <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" [disabled]="isSelf(u)"
                            (click)="ask('role', u)">{{ u.role === 'admin' ? 'Retirer admin' : 'Promouvoir' }}</button>
                    <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" [disabled]="isSelf(u)"
                            (click)="ask('toggle', u)">{{ u.is_active ? 'D\u00e9sactiver' : 'R\u00e9activer' }}</button>
                    <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" [disabled]="isSelf(u)"
                            (click)="ask('reset', u)">Mot de passe</button>
                    <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs hover:!border-red-400/50 hover:!text-red-300"
                            [disabled]="isSelf(u)" (click)="ask('delete', u)">Supprimer</button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="px-4 py-12 text-center text-slate-400">Aucun utilisateur ne correspond &agrave; ces crit&egrave;res</td></tr>
            }
          </tbody>
        </table>
      </div>

      <app-pagination [page]="currentPage()" [pages]="pages()" (pageChange)="setPage($event)" />
    } @else if (!error()) {
      <div class="glass mt-4 h-72 animate-pulse"></div>
    }

    @if (pending(); as p) {
      <div class="animate-fade-in fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
           (click)="pending.set(null)">
        <div class="glass animate-fade-up w-full max-w-md p-6" role="dialog" aria-modal="true"
             (click)="$event.stopPropagation()">
          <h2 class="text-xl font-bold">{{ title(p) }}</h2>
          <p class="mt-2 text-sm text-slate-400">{{ description(p) }}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" class="btn-ghost" (click)="pending.set(null)">Annuler</button>
            <button type="button" [disabled]="busy()" (click)="confirm()"
                    class="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-semibold text-white transition disabled:opacity-50"
                    [class]="p.kind === 'delete' ? 'bg-red-600 hover:bg-red-500' : 'bg-fuchsia-600 hover:bg-fuchsia-500'">
              @if (busy()) { <app-spinner /> En cours... } @else { Confirmer }
            </button>
          </div>
        </div>
      </div>
    }

    @if (tempPassword(); as t) {
      <div class="animate-fade-in fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
           (click)="tempPassword.set(null)">
        <div class="glass animate-fade-up w-full max-w-md p-6" role="dialog" aria-modal="true"
             (click)="$event.stopPropagation()">
          <h2 class="text-xl font-bold">Mot de passe temporaire</h2>
          <p class="mt-2 text-sm text-slate-400">
            Communique-le &agrave; <strong class="text-white">{{ t.username }}</strong>. Il n'est affich&eacute;
            <strong class="text-amber-300">qu'une seule fois</strong> : il ne pourra plus &ecirc;tre consult&eacute;.
          </p>
          <div class="mt-4 flex items-center gap-2">
            <code class="flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-lg tracking-wide select-all">{{ t.temporary_password }}</code>
            <button type="button" class="btn-ghost" (click)="copy(t.temporary_password)">Copier</button>
          </div>
          <div class="mt-6 flex justify-end">
            <button type="button" class="btn-primary" (click)="tempPassword.set(null)">Termin&eacute;</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminUsers {
  private readonly admin = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly form = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    role: new FormControl<Role | ''>('', { nonNullable: true }),
    status: new FormControl<AccountStatus | ''>('', { nonNullable: true }),
  });

  protected readonly query = signal<AdminUserQuery>({ page: 1, page_size: 10 });
  protected readonly result = signal<AdminUserPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly pending = signal<Pending | null>(null);
  protected readonly busy = signal(false);
  protected readonly tempPassword = signal<PasswordReset | null>(null);

  protected readonly currentPage = computed(() => this.query().page ?? 1);
  protected readonly pages = computed(() => {
    const r = this.result();
    return r ? Math.max(1, Math.ceil(r.total / r.page_size)) : 1;
  });

  constructor() {
    this.form.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => {
      const v = this.form.getRawValue();
      this.query.update((q) => ({
        ...q,
        q: v.q.trim() || undefined,
        role: v.role || undefined,
        status: v.status || undefined,
        page: 1,
      }));
    });

    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((q) =>
          this.admin.users(q).pipe(
            catchError((err: HttpErrorResponse) => {
              this.error.set(errorMessage(err));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        if (page) {
          this.result.set(page);
        }
        this.loading.set(false);
      });
  }

  protected isSelf(user: AdminUser): boolean {
    return user.username === this.auth.username();
  }

  protected setPage(page: number): void {
    this.query.update((q) => ({ ...q, page }));
  }

  protected reset(): void {
    this.form.reset({ q: '', role: '', status: '' });
  }

  protected reload(): void {
    this.query.update((q) => ({ ...q }));
  }

  protected ask(kind: ConfirmKind, user: AdminUser): void {
    this.pending.set({ kind, user });
  }

  protected title(p: Pending): string {
    const titles: Record<ConfirmKind, string> = {
      delete: 'Supprimer cet utilisateur ?',
      toggle: p.user.is_active ? 'D\u00e9sactiver ce compte ?' : 'R\u00e9activer ce compte ?',
      role: p.user.role === 'admin' ? 'Retirer le r\u00f4le administrateur ?' : 'Promouvoir en administrateur ?',
      reset: 'R\u00e9initialiser le mot de passe ?',
    };
    return titles[p.kind];
  }

  protected description(p: Pending): string {
    const name = p.user.username;
    const texts: Record<ConfirmKind, string> = {
      delete: `${name} sera supprim\u00e9 d\u00e9finitivement, avec toutes ses notes (j'aime / bof). Action irr\u00e9versible.`,
      toggle: p.user.is_active
        ? `${name} ne pourra plus se connecter et sa session actuelle sera refus\u00e9e.`
        : `${name} pourra de nouveau se connecter.`,
      role: p.user.role === 'admin'
        ? `${name} perdra l'acc\u00e8s \u00e0 l'espace administrateur.`
        : `${name} aura acc\u00e8s \u00e0 toute l'administration (utilisateurs, films, statistiques).`,
      reset: `Un mot de passe temporaire sera g\u00e9n\u00e9r\u00e9 pour ${name}. L'ancien mot de passe cessera de fonctionner.`,
    };
    return texts[p.kind];
  }

  protected confirm(): void {
    const p = this.pending();
    if (!p) {
      return;
    }
    const user = p.user;
    this.busy.set(true);

    if (p.kind === 'reset') {
      this.admin.resetPassword(user.id).subscribe({
        next: (res) => {
          this.busy.set(false);
          this.pending.set(null);
          this.tempPassword.set(res);
        },
        error: (err: HttpErrorResponse) => this.fail(err),
      });
      return;
    }

    let request: Observable<unknown>;
    let success: string;
    if (p.kind === 'delete') {
      request = this.admin.deleteUser(user.id);
      success = `${user.username} a \u00e9t\u00e9 supprim\u00e9`;
    } else if (p.kind === 'toggle') {
      request = this.admin.updateUser(user.id, { is_active: !user.is_active });
      success = user.is_active ? `${user.username} a \u00e9t\u00e9 d\u00e9sactiv\u00e9` : `${user.username} a \u00e9t\u00e9 r\u00e9activ\u00e9`;
    } else {
      request = this.admin.updateUser(user.id, { role: user.role === 'admin' ? 'user' : 'admin' });
      success = `R\u00f4le de ${user.username} mis \u00e0 jour`;
    }

    request.subscribe({
      next: () => {
        this.toast.success(success);
        this.busy.set(false);
        this.pending.set(null);
        this.reload();
      },
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success('Copi\u00e9 dans le presse-papiers');
    } catch {
      this.toast.error('Copie impossible : s\u00e9lectionne le texte manuellement');
    }
  }

  private fail(err: HttpErrorResponse): void {
    this.toast.error(errorMessage(err));
    this.busy.set(false);
  }
}
