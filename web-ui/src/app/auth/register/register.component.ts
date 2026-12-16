import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { RegisterRequest } from '../../core/models/customer.model';
import { getErrorMessage } from '../../core/utils/api-error';
import {
  PHONE_PATTERN,
  POSTAL_CODE_PATTERN,
  fieldsMatch,
  nameValidators,
  passwordValidators,
  showError
} from '../../core/utils/form-validators';

/** Реєстрація покупця; після успішної реєстрації — автоматичний вхід */
@Component({
  selector: 'app-register',
  standalone: false,
  templateUrl: './register.component.html'
})
export class RegisterComponent {
  readonly form: FormGroup;
  submitting = false;
  error = '';

  constructor(
    fb: FormBuilder,
    private route: ActivatedRoute,
    private auth: AuthService,
    private notifications: NotificationService,
    private router: Router
  ) {
    this.form = fb.nonNullable.group(
      {
        firstName: ['', nameValidators],
        lastName: ['', nameValidators],
        email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
        phone: ['', Validators.pattern(PHONE_PATTERN)],
        password: ['', passwordValidators],
        confirmPassword: ['', Validators.required],
        address: fb.nonNullable.group({
          city: ['', Validators.maxLength(100)],
          street: ['', Validators.maxLength(200)],
          postalCode: ['', Validators.pattern(POSTAL_CODE_PATTERN)]
        })
      },
      { validators: fieldsMatch('password', 'confirmPassword') }
    );
  }

  isInvalid(path: string): boolean {
    return showError(this.form, path);
  }

  get passwordsMismatch(): boolean {
    const confirm = this.form.get('confirmPassword');
    return Boolean(this.form.hasError('mismatch') && confirm && (confirm.touched || confirm.dirty));
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { confirmPassword: _confirm, ...value } = this.form.getRawValue();
    const data = value as RegisterRequest;
    this.submitting = true;
    this.error = '';

    this.auth
      .register(data)
      .pipe(switchMap(() => this.auth.login({ email: data.email, password: data.password })))
      .subscribe({
        next: customer => {
          this.notifications.success(`Реєстрація успішна. Вітаємо, ${customer.firstName}!`);
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//');
          this.router.navigateByUrl(safe ? returnUrl : '/cabinet');
        },
        error: error => {
          this.error = getErrorMessage(error, 'Не вдалося зареєструватися');
          this.submitting = false;
        }
      });
  }
}
