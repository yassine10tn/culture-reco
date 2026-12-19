import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface Tab {
  path: string;
  label: string;
  exact: boolean;
}

/** Coque de l'espace administrateur : titre, onglets et contenu de l'onglet actif. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <section class="animate-fade-up pt-8">
      <h1 class="text-3xl font-extrabold sm:text-4xl">Espace <span class="text-gradient">administrateur</span></h1>
      <p class="mt-1 text-slate-400">Statistiques, utilisateurs, catalogue et journal des actions.</p>

      <nav class="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/5 p-1 text-sm" aria-label="Sections">
        @for (t of tabs; track t.path) {
          <a [routerLink]="t.path" routerLinkActive="bg-white/10 !text-white"
             [routerLinkActiveOptions]="{ exact: t.exact }"
             class="rounded-lg px-4 py-2 whitespace-nowrap text-slate-300 transition hover:text-white">
            {{ t.label }}
          </a>
        }
      </nav>

      <div class="mt-6">
        <router-outlet />
      </div>
    </section>
  `,
})
export class AdminLayout {
  protected readonly tabs: Tab[] = [
    { path: '/admin', label: 'Tableau de bord', exact: true },
    { path: '/admin/users', label: 'Utilisateurs', exact: false },
    { path: '/admin/films', label: 'Films', exact: false },
    { path: '/admin/audit', label: 'Journal', exact: false },
  ];
}
