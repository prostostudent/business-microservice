import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { Order, isDeliveryInProgress } from '../../../core/models/order.model';
import { formatDuration } from '../../../core/utils/format';

const TICK_MS = 1000;

/**
 * Орієнтовний час очікування доставки зі зворотним відліком.
 *   <app-delivery-eta [order]="order">                     — блок із прогресом (деталі замовлення)
 *   <app-delivery-eta [order]="order" [compact]="true">    — короткий напис (списки)
 * Відлік рахується від remainingSec з відповіді сервера, тому не залежить від розбіжності годинників.
 */
@Component({
  selector: 'app-delivery-eta',
  standalone: false,
  template: `
    @if (order.delivery; as delivery) {
      @if (inProgress) {
        @if (compact) {
          <span class="eta" title="Орієнтовний час очікування доставки">
            🚚 {{ remainingSec > 0 ? '≈ ' + format(remainingSec) : 'ось-ось' }}
          </span>
        } @else {
          <div class="delivery">
            <div class="delivery__head">
              <span>🚚 Орієнтовний час очікування</span>
              <strong>{{ remainingSec > 0 ? '≈ ' + format(remainingSec) : 'доставляємо…' }}</strong>
            </div>
            <div class="delivery__bar" role="progressbar" [attr.aria-valuenow]="progress" aria-valuemin="0" aria-valuemax="100">
              <span [style.width.%]="progress"></span>
            </div>
            <div class="muted small">
              Доставка очікується близько {{ delivery.estimatedAt | date: 'HH:mm:ss' }}
              @if (order.status === 'new' && cancelSec > 0) {
                · скасувати можна ще ≈ {{ format(cancelSec) }}
              }
            </div>
          </div>
        }
      } @else if (order.status === 'delivered' && !compact) {
        <div class="delivery delivery--done">
          ✅ Доставлено {{ (delivery.deliveredAt ?? delivery.estimatedAt) | date: 'dd.MM.yyyy HH:mm:ss' }}
          <span class="muted small">(час доставки ≈ {{ format(delivery.durationSec) }})</span>
        </div>
      }
    }
  `
})
export class DeliveryEtaComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) order!: Order;
  @Input() compact = false;

  readonly format = formatDuration;
  remainingSec = 0;
  cancelSec = 0;
  progress = 0;

  private deadline = 0;
  private cancelDeadline = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  get inProgress(): boolean {
    return isDeliveryInProgress(this.order);
  }

  ngOnChanges(): void {
    const delivery = this.order.delivery;
    if (!delivery || !this.inProgress) {
      this.stopTimer();
      return;
    }

    const now = Date.now();
    this.deadline = now + (delivery.remainingSec ?? 0) * 1000;
    // Скасування можливе до переходу в «Обробляється»; час рахуємо відносно планового часу доставки
    const processing = delivery.plan.find(step => step.status === 'processing');
    this.cancelDeadline = processing
      ? this.deadline - (Date.parse(delivery.estimatedAt) - Date.parse(processing.at))
      : 0;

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
    const durationMs = (this.order.delivery?.durationSec ?? 0) * 1000;
    const leftMs = Math.max(0, this.deadline - now);
    this.remainingSec = Math.ceil(leftMs / 1000);
    this.cancelSec = Math.max(0, Math.ceil((this.cancelDeadline - now) / 1000));
    this.progress = durationMs ? Math.min(100, Math.max(0, Math.round(100 - (leftMs / durationMs) * 100))) : 0;
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
