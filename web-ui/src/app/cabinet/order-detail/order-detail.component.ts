import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, exhaustMap, filter, interval } from 'rxjs';
import { DeliveryStep, Order, isDeliveryInProgress } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';
import { orderStatusLabel } from '../../shared/pipes/order-status.pipe';

/** Як часто оновлювати замовлення, поки воно доставляється */
const REFRESH_MS = 3000;

/** Деталі замовлення, імітація доставки та скасування (доступне для статусу «Нове») */
@Component({
  selector: 'app-order-detail',
  standalone: false,
  templateUrl: './order-detail.component.html'
})
export class OrderDetailComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  order: Order | null = null;
  loading = true;
  cancelling = false;
  error = '';

  constructor(
    private route: ActivatedRoute,
    private orders: OrderService,
    private notifications: NotificationService
  ) {}

  /** Етапи доставки, які ще попереду */
  get pendingSteps(): DeliveryStep[] {
    const order = this.order;
    if (!order?.delivery || !isDeliveryInProgress(order)) return [];
    const reached = new Set(order.statusHistory.map(entry => entry.status));
    return order.delivery.plan.filter(step => !reached.has(step.status));
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.orders.getById(id).subscribe({
      next: order => {
        this.order = order;
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Замовлення не знайдено');
        this.loading = false;
      }
    });

    // Поки замовлення доставляється — періодично оновлюємо його статус
    interval(REFRESH_MS)
      .pipe(
        filter(() => !this.cancelling && !!this.order && isDeliveryInProgress(this.order)),
        exhaustMap(() => this.orders.getById(id).pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(order => this.applyUpdate(order));
  }

  cancel(): void {
    if (!this.order || !confirm(`Скасувати замовлення ${this.order.orderNumber}?`)) return;
    this.cancelling = true;
    this.orders.cancel(this.order.id).subscribe({
      next: order => {
        this.order = order;
        this.cancelling = false;
        this.notifications.success(`Замовлення ${order.orderNumber} скасовано`);
      },
      error: error => {
        this.notifications.error(getErrorMessage(error, 'Не вдалося скасувати замовлення'));
        this.cancelling = false;
        // Замовлення могли вже почати комплектувати — показуємо актуальний стан
        if (this.order) this.orders.getById(this.order.id).subscribe({ next: order => (this.order = order), error: () => undefined });
      }
    });
  }

  private applyUpdate(order: Order): void {
    const previous = this.order?.status;
    this.order = order;
    if (previous && previous !== order.status) {
      this.notifications.info(`Замовлення ${order.orderNumber}: ${orderStatusLabel(order.status).toLowerCase()}`);
    }
  }
}
