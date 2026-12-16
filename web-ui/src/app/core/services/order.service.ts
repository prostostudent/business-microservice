import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../models/api.model';
import { CreateOrderRequest, Order, OrderStatus } from '../models/order.model';

/** Замовлення покупця: /api/orders */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly apiUrl = `${environment.apiUrl}/orders`;

  constructor(private http: HttpClient) {}

  create(order: CreateOrderRequest): Observable<Order> {
    return this.http.post<{ order: Order }>(this.apiUrl, order).pipe(map(response => response.order));
  }

  list(options: { status?: OrderStatus | ''; page?: number; limit?: number } = {}): Observable<Paginated<Order>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 1))
      .set('limit', String(options.limit ?? 10));
    if (options.status) {
      params = params.set('status', options.status);
    }
    return this.http.get<Paginated<Order>>(this.apiUrl, { params });
  }

  getById(id: string): Observable<Order> {
    return this.http
      .get<{ order: Order }>(`${this.apiUrl}/${encodeURIComponent(id)}`)
      .pipe(map(response => response.order));
  }

  cancel(id: string): Observable<Order> {
    return this.http
      .patch<{ order: Order }>(`${this.apiUrl}/${encodeURIComponent(id)}/cancel`, {})
      .pipe(map(response => response.order));
  }
}
