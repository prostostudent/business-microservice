import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Product } from '../../../core/models/product.model';

/** Картка товару в результатах пошуку */
@Component({
  selector: 'app-product-card',
  standalone: false,
  templateUrl: './product-card.component.html'
})
export class ProductCardComponent {
  @Input({ required: true }) product!: Product;
  @Output() addToCart = new EventEmitter<Product>();
  /** Настав час очікуваної поставки — товар варто перезавантажити */
  @Output() restockArrived = new EventEmitter<Product>();

  /** Кілька головних атрибутів для короткого опису */
  get highlights(): string[] {
    return this.product.attributes
      .filter(attribute => attribute.name !== 'Бренд')
      .slice(0, 3)
      .map(attribute => attribute.value);
  }

  get brand(): string {
    return this.product.attributes.find(attribute => attribute.name === 'Бренд')?.value ?? '';
  }
}
