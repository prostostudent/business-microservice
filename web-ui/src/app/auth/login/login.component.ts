import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';
import { showError } from '../../core/utils/form-validators';

/** Вхід покупця в особистий кабінет */
@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.component.html'
})
export class LoginComponent {
  readonly form: FormGroup;
  readonly sessionExpired: boolean;
  readonly accountDeleted: boolean;
  submitting = false;
  error = '';

  constructor(
    fb: FormBuilder,
    route: ActivatedRoute,
    private auth: AuthService,
    private notifications: NotificationService,
    private router: Router
  ) {
    const params = route.snapshot.queryParamMap;
    this.sessionExpired = params.get('expired') === '1';
    this.accountDeleted = params.get('deleted') === '1';
    this.form = fb.nonNullable.group({
      email: [params.get('email') ?? '', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  isInvalid(path: string): boolean {
    return showError(this.form, path);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    this.error = '';

    this.auth.login(this.form.getRawValue()).subscribe({
      next: customer => {
        this.notifications.success(`Вітаємо, ${customer.firstName}!`);
        this.router.navigateByUrl(this.returnUrl());
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося увійти');
        this.submitting = false;
      }
    });
  }

  private returnUrl(): string {
    const url = this.router.routerState.snapshot.root.queryParamMap.get('returnUrl');
    // Лише внутрішні адреси застосунку
    return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login') ? url : '/cabinet';
  }
}
