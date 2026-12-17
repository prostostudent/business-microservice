import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-product-detail',
  standalone: false,
  templateUrl: './product-detail.component.html'
})
export class ProductDetailComponent implements OnInit {
  product: Product | null = null;
  quantity = 1;
  loading = true;
  error = '';

  constructor(
    private route: ActivatedRoute,
    private products: ProductService,
    private cart: CartService,
    private notifications: NotificationService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.products.getById(id).subscribe({
      next: product => {
        this.product = product;
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося завантажити товар');
        this.loading = false;
      }
    });
  }

  /** Настав час поставки — оновлюємо залишок без спінера */
  reload(): void {
    if (!this.product) return;
    const wasInStock = this.product.inStock;
    this.products.getById(this.product.id).subscribe({
      next: product => {
        this.product = product;
        if (!wasInStock && product.inStock) {
          this.notifications.info(`«${product.name}» знову в наявності`);
        }
      },
      error: () => undefined
    });
  }

  get maxQuantity(): number {
    return Math.min(this.product?.stock ?? 1, 100);
  }

  addToCart(): void {
    if (!this.product) return;
    const quantity = Math.max(1, Math.min(Math.floor(this.quantity) || 1, this.maxQuantity));
    this.cart.add(this.product, quantity);
    this.notifications.success(`«${this.product.name}» × ${quantity} додано до кошика`);
  }
}
