import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';

/** Деталі замовлення та скасування (доступне для статусу «Нове») */
@Component({
  selector: 'app-order-detail',
  standalone: false,
  templateUrl: './order-detail.component.html'
})
export class OrderDetailComponent implements OnInit {
  order: Order | null = null;
  loading = true;
  cancelling = false;
  error = '';

  constructor(
    private route: ActivatedRoute,
    private orders: OrderService,
    private notifications: NotificationService
  ) {}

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
      }
    });
  }
}
