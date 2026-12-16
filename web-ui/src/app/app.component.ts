import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Customer } from './core/models/customer.model';
import { AuthService } from './core/services/auth.service';
import { CartService } from './core/services/cart.service';
import { NotificationService, Toast } from './core/services/notification.service';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html'
})
export class AppComponent {
  readonly customer$: Observable<Customer | null>;
  readonly cartCount$: Observable<number>;
  readonly toasts$: Observable<Toast[]>;
  readonly year = new Date().getFullYear();

  constructor(
    private auth: AuthService,
    private cart: CartService,
    private notifications: NotificationService
  ) {
    this.customer$ = auth.customer$;
    this.cartCount$ = cart.count$;
    this.toasts$ = notifications.toasts$;
  }

  logout(): void {
    this.auth.logout();
    this.notifications.info('Ви вийшли з облікового запису');
  }

  dismiss(id: number): void {
    this.notifications.dismiss(id);
  }
}
