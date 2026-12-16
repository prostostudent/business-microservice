import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Customer, UpdateProfileRequest } from '../../core/models/customer.model';
import { CustomerService } from '../../core/services/customer.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';
import { PHONE_PATTERN, POSTAL_CODE_PATTERN, nameValidators, showError } from '../../core/utils/form-validators';

/** Зміна особистих даних покупця (PUT /api/customers/me) */
@Component({
  selector: 'app-profile',
  standalone: false,
  templateUrl: './profile.component.html'
})
export class ProfileComponent implements OnInit {
  readonly form: FormGroup;
  private customer: Customer | null = null;
  loading = true;
  saving = false;
  error = '';

  constructor(
    fb: FormBuilder,
    private customers: CustomerService,
    private notifications: NotificationService
  ) {
    this.form = fb.nonNullable.group({
      firstName: ['', nameValidators],
      lastName: ['', nameValidators],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
      phone: ['', Validators.pattern(PHONE_PATTERN)],
      address: fb.nonNullable.group({
        city: ['', Validators.maxLength(100)],
        street: ['', Validators.maxLength(200)],
        postalCode: ['', Validators.pattern(POSTAL_CODE_PATTERN)]
      })
    });
  }

  ngOnInit(): void {
    this.customers.getProfile().subscribe({
      next: customer => {
        this.fill(customer);
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося завантажити профіль');
        this.loading = false;
      }
    });
  }

  isInvalid(path: string): boolean {
    return showError(this.form, path);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.error = '';

    this.customers.updateProfile(this.form.getRawValue() as UpdateProfileRequest).subscribe({
      next: customer => {
        this.fill(customer);
        this.saving = false;
        this.notifications.success('Особисті дані оновлено');
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося зберегти зміни');
        this.saving = false;
      }
    });
  }

  /** Скасувати незбережені зміни */
  reset(): void {
    this.error = '';
    if (this.customer) this.fill(this.customer);
  }

  private fill(customer: Customer): void {
    this.customer = customer;
    this.form.reset({
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      phone: customer.phone,
      address: { ...customer.address }
    });
  }
}
