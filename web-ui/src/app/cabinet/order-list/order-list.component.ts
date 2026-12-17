import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, exhaustMap, filter, interval } from 'rxjs';
import { Order, OrderStatus, isDeliveryInProgress } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { getErrorMessage } from '../../core/utils/api-error';

const PAGE_SIZE = 10;
/** Як часто оновлювати список, поки якесь замовлення доставляється */
const REFRESH_MS = 5000;

/** Перегляд замовлень в особистому кабінеті (фільтр за статусом + пагінація) */
@Component({
  selector: 'app-order-list',
  standalone: false,
  templateUrl: './order-list.component.html'
})
export class OrderListComponent implements OnInit {
  readonly statuses: OrderStatus[] = ['new', 'processing', 'shipped', 'delivered', 'cancelled'];
  private readonly destroyRef = inject(DestroyRef);

  orders: Order[] = [];
  status: OrderStatus | '' = '';
  page = 1;
  pages = 1;
  total = 0;
  loading = true;
  error = '';

  constructor(
    private ordersApi: OrderService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const status = params.get('status') as OrderStatus | null;
      this.status = status && this.statuses.includes(status) ? status : '';
      this.page = Math.max(1, Number(params.get('page')) || 1);
      this.load();
    });

    // Тихе оновлення статусів, поки хоча б одне замовлення на сторінці доставляється
    interval(REFRESH_MS)
      .pipe(
        filter(() => !this.loading && this.orders.some(isDeliveryInProgress)),
        exhaustMap(() =>
          this.ordersApi.list({ status: this.status, page: this.page, limit: PAGE_SIZE }).pipe(catchError(() => EMPTY))
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => {
        this.orders = result.items;
        this.total = result.total;
        this.pages = result.pages;
      });
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.ordersApi.list({ status: this.status, page: this.page, limit: PAGE_SIZE }).subscribe({
      next: result => {
        this.orders = result.items;
        this.total = result.total;
        this.pages = result.pages;
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося завантажити замовлення');
        this.loading = false;
      }
    });
  }

  changeStatus(status: OrderStatus | ''): void {
    this.navigate({ status: status || null, page: null });
  }

  changePage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' });
  }
}
