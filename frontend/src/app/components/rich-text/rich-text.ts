import { Component, computed, input } from '@angular/core';

interface Segment {
  text: string;
  bold: boolean;
}

/** Transforme le texte du LLM en segments (gras / normal) : aucun innerHTML, donc aucun risque XSS. */
function parse(text: string): Segment[][] {
  return text
    .split('\n')
    .map((line) => line.trim().replace(/^[-*\u2022]\s+/, ''))
    .filter((line) => line.length > 0)
    .map((line) =>
      line
        .split('**')
        .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
        .filter((s) => s.text.length > 0),
    );
}

@Component({
  selector: 'app-rich-text',
  template: `
    @for (line of lines(); track $index) {
      <p class="[&:not(:first-child)]:mt-2">
        @for (s of line; track $index) {
          @if (s.bold) {
            <strong class="font-semibold text-white">{{ s.text }}</strong>
          } @else {
            <span>{{ s.text }}</span>
          }
        }
      </p>
    }
  `,
})
export class RichText {
  readonly text = input.required<string>();
  protected readonly lines = computed(() => parse(this.text()));
}