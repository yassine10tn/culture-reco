import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Validateur personnalise : une liste "a, b, c" doit contenir au moins un element. */
export const atLeastOneItem: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  const items =
    typeof value === 'string'
      ? value.split(',').map((s) => s.trim()).filter((s) => s.length > 0)
      : [];
  return items.length > 0 ? null : { emptyList: true };
};