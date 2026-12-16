import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** Ті самі правила, що й у валідаторах User microservice */
export const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/;
export const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;
export const POSTAL_CODE_PATTERN = /^\d{5}$/;

/** Пароль: 8–128 символів, хоча б одна літера та одна цифра */
export const passwordValidators: ValidatorFn[] = [
  Validators.required,
  Validators.minLength(8),
  Validators.maxLength(128),
  Validators.pattern(/^(?=.*[A-Za-zА-Яа-яІіЇїЄєҐґ])(?=.*\d).+$/)
];

export const nameValidators: ValidatorFn[] = [
  Validators.required,
  Validators.maxLength(64),
  Validators.pattern(NAME_PATTERN)
];

/** Перевірка збігу двох полів форми (пароль і підтвердження) */
export function fieldsMatch(field: string, confirmField: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const form = group as FormGroup;
    const value = form.get(field)?.value;
    const confirm = form.get(confirmField)?.value;
    return value && confirm && value !== confirm ? { mismatch: true } : null;
  };
}

/** Поле показує помилку після взаємодії користувача */
export function showError(form: FormGroup, path: string): boolean {
  const control = form.get(path);
  return Boolean(control && control.invalid && (control.touched || control.dirty));
}
