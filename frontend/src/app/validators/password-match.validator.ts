import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Validateur personnalise (niveau FormGroup) : password === confirm. */
export const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password: unknown = group.get('password')?.value;
  const confirm: unknown = group.get('confirm')?.value;
  return password && confirm && password !== confirm ? { passwordsMismatch: true } : null;
};