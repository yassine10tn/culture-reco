import { Pipe, PipeTransform } from '@angular/core';

/** Pipe personnalise : coupe un texte long et ajoute "...". */
@Pipe({ name: 'truncate' })
export class TruncatePipe implements PipeTransform {
  transform(value: string | null | undefined, limit = 150): string {
    if (!value) {
      return '';
    }
    return value.length > limit ? value.slice(0, limit).trimEnd() + '...' : value;
  }
}