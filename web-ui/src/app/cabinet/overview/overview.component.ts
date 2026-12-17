import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, exhaustMap, filter, interval } from 'rxjs';
import { CabinetData, isDeliveryInProgress } from '../../core/models/order.model';
import { CustomerService } from '../../core/services/customer.service';
import { getErrorMessage } from '../../core/utils/api-error';

/** Як часто оновлювати кабінет, поки якесь замовлення доставляється */
const REFRESH_MS = 5000;

/**
 * Огляд кабінету: профіль + статистика + останні замовлення.
 * Дані отримуються одним запитом GET /api/cabinet (агрегація в API Gateway).
 */
@Component({
  selector: 'app-overview',
  standalone: false,
  templateUrl: './overview.component.html'
})
export class OverviewComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  data: CabinetData | null = null;
  loading = true;
  error = '';

  constructor(private customers: CustomerService) {}

  ngOnInit(): void {
    this.load();

    // Тихе оновлення, поки останні замовлення доставляються
    interval(REFRESH_MS)
      .pipe(
        filter(() => !this.loading && !!this.data?.recentOrders.some(isDeliveryInProgress)),
        exhaustMap(() => this.customers.getCabinet().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(data => (this.data = data));
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.customers.getCabinet().subscribe({
      next: data => {
        this.data = data;
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося завантажити кабінет');
        this.loading = false;
      }
    });
  }

  get hasAddress(): boolean {
    const address = this.data?.customer.address;
    return Boolean(address && (address.city || address.street));
  }
}
