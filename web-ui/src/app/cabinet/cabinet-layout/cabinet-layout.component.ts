import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Customer } from '../../core/models/customer.model';
import { AuthService } from '../../core/services/auth.service';

/** Макет особистого кабінету: бокове меню + дочірні сторінки */
@Component({
  selector: 'app-cabinet-layout',
  standalone: false,
  template: `
    <div class="cabinet">
      <aside class="card cabinet__menu">
        @if (customer$ | async; as customer) {
          <div class="cabinet__user">
            <div class="avatar">{{ customer.firstName.charAt(0) }}{{ customer.lastName.charAt(0) }}</div>
            <div>
              <strong>{{ customer.fullName }}</strong>
              <div class="muted small">{{ customer.email }}</div>
            </div>
          </div>
        }
        <nav class="cabinet__nav">
          <a routerLink="overview" routerLinkActive="active">🏠 Огляд</a>
          <a routerLink="orders" routerLinkActive="active">📦 Мої замовлення</a>
          <a routerLink="profile" routerLinkActive="active">👤 Особисті дані</a>
          <a routerLink="security" routerLinkActive="active">🔒 Безпека</a>
        </nav>
      </aside>
      <section class="cabinet__content">
        <router-outlet></router-outlet>
      </section>
    </div>
  `
})
export class CabinetLayoutComponent {
  readonly customer$: Observable<Customer | null>;

  constructor(auth: AuthService) {
    this.customer$ = auth.customer$;
  }
}
