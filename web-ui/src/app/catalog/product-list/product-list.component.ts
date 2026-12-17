import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { Subscription, catchError, of, switchMap, tap } from 'rxjs';
import { Paginated } from '../../core/models/api.model';
import { Product, ProductFacets, ProductSearchParams, ProductSort } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { NotificationService } from '../../core/services/notification.service';
import { getErrorMessage } from '../../core/utils/api-error';

interface FilterModel {
  q: string;
  name: string;
  description: string;
  minPrice: number | null;
  maxPrice: number | null;
  category: string;
  inStock: boolean;
  sort: ProductSort;
}

const PAGE_SIZE = 9;

const emptyFilter = (): FilterModel => ({
  q: '',
  name: '',
  description: '',
  minPrice: null,
  maxPrice: null,
  category: '',
  inStock: false,
  sort: 'name_asc'
});

/**
 * Каталог: пошук товарів за назвою, ціною, описом та атрибутами.
 * Фільтри зберігаються в query-параметрах URL (/products?q=...&attr=Колір:Чорний),
 * тож результати пошуку можна оновити сторінку або поділитися посиланням.
 */
@Component({
  selector: 'app-product-list',
  standalone: false,
  templateUrl: './product-list.component.html'
})
export class ProductListComponent implements OnInit, OnDestroy {
  filter: FilterModel = emptyFilter();
  attributeSelections: Record<string, string> = {};
  showAdvanced = false;

  facets: ProductFacets | null = null;
  result: Paginated<Product> | null = null;
  loading = false;
  error = '';

  readonly sortOptions: { value: ProductSort; label: string }[] = [
    { value: 'name_asc', label: 'За назвою (А–Я)' },
    { value: 'name_desc', label: 'За назвою (Я–А)' },
    { value: 'price_asc', label: 'Спочатку дешевші' },
    { value: 'price_desc', label: 'Спочатку дорожчі' },
    { value: 'newest', label: 'Новинки' }
  ];

  private subscription?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private products: ProductService,
    private cart: CartService,
    private notifications: NotificationService
  ) {}

  ngOnInit(): void {
    this.products.getFacets().subscribe({
      next: facets => (this.facets = facets),
      error: () => (this.facets = null)
    });

    this.subscription = this.route.queryParamMap
      .pipe(
        tap(params => this.readParams(params)),
        tap(() => {
          this.loading = true;
          this.error = '';
        }),
        switchMap(params =>
          this.products.search(this.toSearchParams(params)).pipe(
            catchError(error => {
              this.error = getErrorMessage(error, 'Не вдалося завантажити товари');
              return of(null);
            })
          )
        )
      )
      .subscribe(result => {
        this.result = result;
        this.loading = false;
      });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  get activeFiltersCount(): number {
    const f = this.filter;
    const base = [f.q, f.name, f.description, f.category].filter(Boolean).length
      + (f.minPrice !== null ? 1 : 0) + (f.maxPrice !== null ? 1 : 0) + (f.inStock ? 1 : 0);
    return base + Object.values(this.attributeSelections).filter(Boolean).length;
  }

  search(): void {
    this.navigate(1);
  }

  reset(): void {
    this.filter = emptyFilter();
    this.attributeSelections = {};
    this.navigate(1);
  }

  changeSort(): void {
    this.navigate(1);
  }

  changePage(page: number): void {
    this.navigate(page);
  }

  addToCart(product: Product): void {
    this.cart.add(product, 1);
    this.notifications.success(`«${product.name}» додано до кошика`);
  }

  /** Настав час поставки — оновлюємо лише цей товар, не перезавантажуючи весь список */
  reloadProduct(product: Product): void {
    this.products.getById(product.id).subscribe({
      next: updated => {
        if (!this.result) return;
        this.result = {
          ...this.result,
          items: this.result.items.map(item => (item.id === updated.id ? updated : item))
        };
        if (!product.inStock && updated.inStock) {
          this.notifications.info(`«${updated.name}» знову в наявності`);
        }
      },
      error: () => undefined
    });
  }

  private navigate(page: number): void {
    const f = this.filter;
    const queryParams: Params = {
      q: f.q.trim() || null,
      name: f.name.trim() || null,
      description: f.description.trim() || null,
      minPrice: f.minPrice ?? null,
      maxPrice: f.maxPrice ?? null,
      category: f.category || null,
      inStock: f.inStock ? 'true' : null,
      sort: f.sort !== 'name_asc' ? f.sort : null,
      attr: Object.entries(this.attributeSelections)
        .filter(([, value]) => Boolean(value))
        .map(([name, value]) => `${name}:${value}`),
      page: page > 1 ? page : null
    };
    this.router.navigate([], { relativeTo: this.route, queryParams });
  }

  /** URL → стан форми фільтрів */
  private readParams(params: ParamMap): void {
    const number = (key: string): number | null => {
      const value = params.get(key);
      return value !== null && value !== '' && !Number.isNaN(Number(value)) ? Number(value) : null;
    };
    this.filter = {
      q: params.get('q') ?? '',
      name: params.get('name') ?? '',
      description: params.get('description') ?? '',
      minPrice: number('minPrice'),
      maxPrice: number('maxPrice'),
      category: params.get('category') ?? '',
      inStock: params.get('inStock') === 'true',
      sort: (params.get('sort') as ProductSort | null) ?? 'name_asc'
    };
    this.attributeSelections = {};
    for (const item of params.getAll('attr')) {
      const separator = item.indexOf(':');
      if (separator > 0) {
        this.attributeSelections[item.slice(0, separator)] = item.slice(separator + 1);
      }
    }
    if (this.filter.name || this.filter.description) {
      this.showAdvanced = true;
    }
  }

  /** URL → параметри запиту до API */
  private toSearchParams(params: ParamMap): ProductSearchParams {
    return {
      q: params.get('q') ?? undefined,
      name: params.get('name') ?? undefined,
      description: params.get('description') ?? undefined,
      minPrice: this.filter.minPrice ?? undefined,
      maxPrice: this.filter.maxPrice ?? undefined,
      category: params.get('category') ?? undefined,
      attr: params.getAll('attr'),
      inStock: params.get('inStock') === 'true',
      sort: this.filter.sort,
      page: Number(params.get('page')) || 1,
      limit: PAGE_SIZE
    };
  }
}
