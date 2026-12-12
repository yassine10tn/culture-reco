import { Component, input } from '@angular/core';

/** Composant reutilisable : petit spinner (taille via input()). */
@Component({
  selector: 'app-spinner',
  template: `
    <svg class="animate-spin" [attr.width]="size()" [attr.height]="size()"
         viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  `,
})
export class Spinner {
  readonly size = input(16);
}