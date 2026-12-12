import { Component, inject } from '@angular/core';

import { ToastKind, ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
         aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="glass animate-fade-up pointer-events-auto flex items-start gap-3 border-l-4 px-4 py-3 text-sm"
             [class]="border(t.kind)">
          <span class="flex-1">{{ t.message }}</span>
          <button type="button" class="text-slate-400 transition hover:text-white" aria-label="Fermer"
                  (click)="toast.dismiss(t.id)">&times;</button>
        </div>
      }
    </div>
  `,
})
export class ToastContainer {
  protected readonly toast = inject(ToastService);

  protected border(kind: ToastKind): string {
    return kind === 'success'
      ? 'border-l-emerald-400'
      : kind === 'error'
        ? 'border-l-red-400'
        : 'border-l-violet-400';
  }
}