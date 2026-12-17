import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { Product } from '../../../core/models/product.model';
import { formatDuration } from '../../../core/utils/format';

const TICK_MS = 1000;
/** Скільки чекати після планового часу, перш ніж просити оновити товар (сервер перевіряє склад кожні 2 с) */
const ARRIVAL_GRACE_MS = 3000;

/**
 * Очікувана поставка товару зі зворотним відліком:
 *   «Очікується поставка ≈ 52 с» — товар закінчився;
 *   «+1 шт. надійде ≈ 52 с» — товар є, але склад ще поповнюється ([showWhenInStock]="true").
 * Коли час поставки минув, подія (arrived) просить батьківський компонент оновити товар.
 */
@Component({
  selector: 'app-restock-eta',
  standalone: false,
  template: `
    @if (product.restock && (!product.inStock || showWhenInStock)) {
      <span class="restock" title="Імітація постачальника: склад поповнюється по 1 шт.">
        @if (product.inStock) {
          🚚 +1 шт. надійде {{ remainingSec > 0 ? '≈ ' + format(remainingSec) : 'ось-ось' }}
        } @else {
          🚚 Очікується поставка {{ remainingSec > 0 ? '≈ ' + format(remainingSec) : 'ось-ось' }}
        }
      </span>
    }
  `
})
export class RestockEtaComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) product!: Product;
  @Input() showWhenInStock = false;
  @Output() arrived = new EventEmitter<Product>();

  readonly format = formatDuration;
  remainingSec = 0;

  private deadline = 0;
  private notified = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnChanges(): void {
    const restock = this.product.restock;
    if (!restock) {
      this.stopTimer();
      return;
    }
    this.deadline = Date.now() + restock.remainingSec * 1000;
    this.notified = false;
    this.update();
    if (!this.timer) {
      this.timer = setInterval(() => this.update(), TICK_MS);
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private update(): void {
    const now = Date.now();
    this.remainingSec = Math.max(0, Math.ceil((this.deadline - now) / 1000));
    if (!this.notified && now >= this.deadline + ARRIVAL_GRACE_MS) {
      this.notified = true;
      this.arrived.emit(this.product);
    }
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
