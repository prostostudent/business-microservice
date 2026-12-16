import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../models/api.model';
import { Product, ProductFacets, ProductSearchParams } from '../models/product.model';

/** Каталог товарів: /api/products */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly apiUrl = `${environment.apiUrl}/products`;
  private facets$: Observable<ProductFacets> | null = null;

  constructor(private http: HttpClient) {}

  /** Пошук товарів за назвою, ціною, описом та атрибутами */
  search(filter: ProductSearchParams): Observable<Paginated<Product>> {
    let params = new HttpParams();
    Object.entries(filter).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === false) {
        return;
      }
      if (Array.isArray(value)) {
        value.forEach(item => (params = params.append(key, item)));
      } else {
        params = params.set(key, String(value));
      }
    });
    return this.http.get<Paginated<Product>>(this.apiUrl, { params });
  }

  getById(id: string): Observable<Product> {
    return this.http
      .get<{ product: Product }>(`${this.apiUrl}/${encodeURIComponent(id)}`)
      .pipe(map(response => response.product));
  }

  /** Значення для фільтрів (кешуються на час роботи застосунку) */
  getFacets(): Observable<ProductFacets> {
    if (!this.facets$) {
      this.facets$ = this.http.get<ProductFacets>(`${this.apiUrl}/facets`).pipe(shareReplay(1));
    }
    return this.facets$;
  }
}
