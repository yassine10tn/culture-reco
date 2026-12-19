import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';

import { AuditEntry } from '../../models/admin.model';
import { AdminService } from '../../services/admin.service';
import { errorMessage } from '../../services/http-error';

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe],
  template: `
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">Journal des actions</h2>
        <p class="text-sm text-slate-400">Les 50 derni&egrave;res actions effectu&eacute;es par les administrateurs.</p>
      </div>
      <button type="button" class="btn-ghost !px-4 !py-2 text-sm" [disabled]="loading()" (click)="load()">Actualiser</button>
    </div>

    @if (error()) {
      <p class="alert-error mt-4">{{ error() }}</p>
    }

    @if (loading() && entries().length === 0 && !error()) {
      <div class="glass mt-4 h-56 animate-pulse"></div>
    } @else {
      <div class="glass mt-4 overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
            <tr>
              <th class="px-4 py-3">Date</th>
              <th class="px-4 py-3">Administrateur</th>
              <th class="px-4 py-3">Action</th>
              <th class="px-4 py-3">Cible</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            @for (e of entries(); track e.id) {
              <tr class="transition hover:bg-white/5">
                <td class="px-4 py-3 whitespace-nowrap text-slate-400">{{ e.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td class="px-4 py-3 font-medium">{{ e.admin_username }}</td>
                <td class="px-4 py-3">
                  <span class="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">{{ label(e.action) }}</span>
                </td>
                <td class="px-4 py-3 text-slate-300">{{ e.target }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="px-4 py-12 text-center text-slate-400">Aucune action enregistr&eacute;e pour l'instant</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AdminAudit implements OnInit {
  private readonly admin = inject(AdminService);

  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  private readonly labels: Record<string, string> = {
    'user.update': 'Modification',
    'user.delete': 'Suppression',
    'user.reset_password': 'Mot de passe r\u00e9initialis\u00e9',
  };

  ngOnInit(): void {
    this.load();
  }

  protected label(action: string): string {
    return this.labels[action] ?? action;
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.admin.audit(50).subscribe({
      next: (list) => {
        this.entries.set(list);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
