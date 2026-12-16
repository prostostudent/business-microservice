import { Component } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';
import { fieldsMatch, passwordValidators, showError } from '../../core/utils/form-validators';

/** Фраза, яку покупець вводить для підтвердження видалення облікового запису */
export const DELETE_CONFIRMATION = 'ВИДАЛИТИ';

/**
 * Безпека: зміна пароля та видалення особистих даних.
 * User microservice повністю видаляє дані покупця, а Business microservice
 * виконує soft delete його замовлень (через подію customer.deleted у RabbitMQ).
 */
@Component({
  selector: 'app-security',
  standalone: false,
  templateUrl: './security.component.html'
})
export class SecurityComponent {
  readonly deleteConfirmation = DELETE_CONFIRMATION;
  readonly passwordForm: FormGroup;
  readonly confirmControl = new FormControl('', { nonNullable: true });
  changing = false;
  deleting = false;
  passwordError = '';
  deleteError = '';

  constructor(
    fb: FormBuilder,
    private auth: AuthService,
    private customers: CustomerService,
    private notifications: NotificationService,
    private router: Router
  ) {
    this.passwordForm = fb.nonNullable.group(
      {
        currentPassword: ['', Validators.required],
        newPassword: ['', passwordValidators],
        confirmPassword: ['', Validators.required]
      },
      { validators: fieldsMatch('newPassword', 'confirmPassword') }
    );
  }

  isInvalid(path: string): boolean {
    return showError(this.passwordForm, path);
  }

  get passwordsMismatch(): boolean {
    const confirm = this.passwordForm.get('confirmPassword');
    return Boolean(this.passwordForm.hasError('mismatch') && confirm && (confirm.touched || confirm.dirty));
  }

  get canDelete(): boolean {
    return this.confirmControl.value.trim().toUpperCase() === DELETE_CONFIRMATION && !this.deleting;
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    const email = this.auth.currentCustomer?.email ?? '';
    this.changing = true;
    this.passwordError = '';

    // Після зміни пароля сервіс анулює всі refresh-токени, тому одразу входимо з новим паролем
    this.customers
      .changePassword({ currentPassword, newPassword })
      .pipe(switchMap(() => this.auth.login({ email, password: newPassword })))
      .subscribe({
        next: () => {
          this.changing = false;
          this.passwordForm.reset();
          this.notifications.success('Пароль змінено. Інші сесії завершено.');
        },
        error: error => {
          this.changing = false;
          this.passwordError = getErrorMessage(error, 'Не вдалося змінити пароль');
        }
      });
  }

  deleteAccount(): void {
    if (!this.canDelete) return;
    this.deleting = true;
    this.deleteError = '';

    this.customers.deleteAccount().subscribe({
      next: () => {
        this.auth.clearSession();
        this.notifications.info('Особисті дані видалено');
        this.router.navigate(['/login'], { queryParams: { deleted: 1 } });
      },
      error: error => {
        this.deleting = false;
        this.deleteError = getErrorMessage(error, 'Не вдалося видалити обліковий запис');
      }
    });
  }
}
