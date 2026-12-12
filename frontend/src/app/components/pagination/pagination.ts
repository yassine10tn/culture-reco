import { Component, input, model } from '@angular/core';

/** Composant reutilisable : la page courante est un model() (liaison bidirectionnelle). */
@Component({
  selector: 'app-pagination',
  template: `
    @if (pages() > 1) {
      <nav class="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
        <button type="button" class="btn-ghost !px-4 !py-2 text-sm" [disabled]="page() <= 1" (click)="go(-1)">
          &larr; Pr&eacute;c&eacute;dent
        </button>
        <span class="text-sm text-slate-400">Page <strong class="text-white">{{ page() }}</strong> sur {{ pages() }}</span>
        <button type="button" class="btn-ghost !px-4 !py-2 text-sm" [disabled]="page() >= pages()" (click)="go(1)">
          Suivant &rarr;
        </button>
      </nav>
    }
  `,
})
export class Pagination {
  readonly page = model.required<number>();
  readonly pages = input.required<number>();

  protected go(delta: number): void {
    const next = this.page() + delta;
    if (next >= 1 && next <= this.pages()) {
      this.page.set(next);
    }
  }
}