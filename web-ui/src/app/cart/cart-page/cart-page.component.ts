import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { CartItem, CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { OrderService } from '../../core/services/order.service';
import { NotificationService } from '../../core/services/notification.service';
import { Customer } from '../../core/models/customer.model';
import { getErrorMessage } from '../../core/utils/api-error';
import { formatDuration } from '../../core/utils/format';

const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/;

/** Кошик і оформлення замовлення товару(-ів) */
@Component({
  selector: 'app-cart-page',
  standalone: false,
  templateUrl: './cart-page.component.html'
})
export class CartPageComponent implements OnInit {
  readonly items$: Observable<CartItem[]>;
  readonly total$: Observable<number>;
  readonly checkoutForm: FormGroup;
  submitting = false;
  error = '';

  constructor(
    fb: FormBuilder,
    private cart: CartService,
    private auth: AuthService,
    private customers: CustomerService,
    private orders: OrderService,
    private notifications: NotificationService,
    private router: Router
  ) {
    this.items$ = cart.items$;
    this.total$ = cart.total$;
    this.checkoutForm = fb.nonNullable.group({
      city: ['', [Validators.required, Validators.maxLength(100)]],
      street: ['', [Validators.required, Validators.maxLength(200)]],
      postalCode: ['', [Validators.pattern(/^\d{5}$/)]],
      contactPhone: ['', [Validators.pattern(PHONE_PATTERN)]],
      comment: ['', [Validators.maxLength(500)]]
    });
  }

  get isAuthenticated(): boolean {
    return this.auth.isAuthenticated;
  }

  ngOnInit(): void {
    if (!this.isAuthenticated) return;
    const stored = this.auth.currentCustomer;
    if (stored) this.prefill(stored);
    // Актуальні дані профілю (адреса доставки за замовчуванням)
    this.customers.getProfile().subscribe({ next: customer => this.prefill(customer), error: () => undefined });
  }

  changeQuantity(item: CartItem, quantity: number | string): void {
    this.cart.updateQuantity(item.productId, Number(quantity) || 1);
  }

  remove(item: CartItem): void {
    this.cart.remove(item.productId);
  }

  isInvalid(name: string): boolean {
    const control = this.checkoutForm.get(name);
    return Boolean(control && control.invalid && (control.touched || control.dirty));
  }

  placeOrder(): void {
    if (!this.isAuthenticated) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/cart' } });
      return;
    }
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    const value = this.checkoutForm.getRawValue() as Record<string, string>;
    this.submitting = true;
    this.error = '';

    this.orders
      .create({
        items: this.cart.items.map(item => ({ productId: item.productId, quantity: item.quantity })),
        shippingAddress: { city: value['city'], street: value['street'], postalCode: value['postalCode'] },
        contactPhone: value['contactPhone'] || undefined,
        comment: value['comment'] || undefined
      })
      .subscribe({
        next: order => {
          this.cart.clear();
          const eta = order.delivery?.remainingSec ? ` · доставка ≈ ${formatDuration(order.delivery.remainingSec)}` : '';
          this.notifications.success(`Замовлення ${order.orderNumber} оформлено${eta}`);
          this.router.navigate(['/cabinet/orders', order.id]);
        },
        error: error => {
          this.error = getErrorMessage(error, 'Не вдалося оформити замовлення');
          this.submitting = false;
        }
      });
  }

  private prefill(customer: Customer): void {
    const form = this.checkoutForm;
    const patch: Record<string, string> = {};
    if (!form.get('city')?.dirty) patch['city'] = customer.address.city;
    if (!form.get('street')?.dirty) patch['street'] = customer.address.street;
    if (!form.get('postalCode')?.dirty) patch['postalCode'] = customer.address.postalCode;
    if (!form.get('contactPhone')?.dirty) patch['contactPhone'] = customer.phone;
    form.patchValue(patch);
  }
}
