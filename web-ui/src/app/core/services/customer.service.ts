import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChangePasswordRequest, Customer, UpdateProfileRequest } from '../models/customer.model';
import { CabinetData } from '../models/order.model';
import { AuthService } from './auth.service';

/** Особистий кабінет покупця: /api/customers/me та агрегований /api/cabinet */
@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly apiUrl = `${environment.apiUrl}/customers/me`;

  constructor(private http: HttpClient, private auth: AuthService) {}

  getProfile(): Observable<Customer> {
    return this.http.get<{ customer: Customer }>(this.apiUrl).pipe(
      map(response => response.customer),
      tap(customer => this.auth.setCustomer(customer))
    );
  }

  /** Профіль + останні замовлення одним запитом (агрегація в API Gateway) */
  getCabinet(): Observable<CabinetData> {
    return this.http.get<CabinetData>(`${environment.apiUrl}/cabinet`).pipe(
      tap(data => this.auth.setCustomer(data.customer))
    );
  }

  updateProfile(data: UpdateProfileRequest): Observable<Customer> {
    return this.http.put<{ customer: Customer }>(this.apiUrl, data).pipe(
      map(response => response.customer),
      tap(customer => this.auth.setCustomer(customer))
    );
  }

  changePassword(data: ChangePasswordRequest): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/password`, data);
  }

  /** Повне видалення особистих даних покупця */
  deleteAccount(): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(this.apiUrl);
  }
}
