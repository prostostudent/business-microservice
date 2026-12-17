import { Pipe, PipeTransform } from '@angular/core';
import { OrderStatus } from '../../core/models/order.model';

const LABELS: Record<OrderStatus, string> = {
  new: 'Нове',
  processing: 'Обробляється',
  shipped: 'Відправлено',
  delivered: 'Доставлено',
  cancelled: 'Скасовано'
};

/** Назва статусу замовлення українською (для коду, наприклад сповіщень) */
export function orderStatusLabel(status: OrderStatus | string | null | undefined): string {
  return status ? (LABELS[status as OrderStatus] ?? status) : '';
}

/** Назва статусу замовлення українською: {{ order.status | orderStatus }} */
@Pipe({ name: 'orderStatus', standalone: false })
export class OrderStatusPipe implements PipeTransform {
  transform(status: OrderStatus | string | null | undefined): string {
    return orderStatusLabel(status);
  }
}
