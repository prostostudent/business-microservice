import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthSession, Customer, LoginRequest, RegisterRequest } from '../models/customer.model';

const ACCESS_TOKEN_KEY = 'shop.accessToken';
const REFRESH_TOKEN_KEY = 'shop.refreshToken';
const CUSTOMER_KEY = 'shop.customer';

/**
 * Автентифікація покупця через API Gateway (/api/auth/*).
 * Access JWT і refresh-токен зберігаються в localStorage;
 * коли JWT прострочено, AuthInterceptor отримує новий через refresh().
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private readonly customerSubject = new BehaviorSubject<Customer | null>(this.readStoredCustomer());
  private refreshInFlight$: Observable<string> | null = null;

  /** Поточний покупець (null — гість) */
  readonly customer$ = this.customerSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {}

  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  get isAuthenticated(): boolean {
    return Boolean(this.accessToken || this.refreshToken);
  }

  get currentCustomer(): Customer | null {
    return this.customerSubject.value;
  }

  register(data: RegisterRequest): Observable<Customer> {
    return this.http
      .post<{ customer: Customer }>(`${this.apiUrl}/register`, data)
      .pipe(map(response => response.customer));
  }

  login(credentials: LoginRequest): Observable<Customer> {
    return this.http.post<AuthSession>(`${this.apiUrl}/login`, credentials).pipe(
      tap(session => this.storeSession(session)),
      map(session => session.customer as Customer)
    );
  }

  /**
   * Новий access JWT за refresh-токеном. Паралельні виклики використовують один запит.
   */
  refresh(): Observable<string> {
    const refreshToken = this.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http
        .post<AuthSession>(`${this.apiUrl}/refresh`, { refreshToken })
        .pipe(
          tap(session => this.storeSession(session)),
          map(session => session.accessToken),
          finalize(() => (this.refreshInFlight$ = null)),
          shareReplay(1)
        );
    }
    return this.refreshInFlight$;
  }

  logout(): void {
    const refreshToken = this.refreshToken;
    if (refreshToken) {
      // Анулюємо refresh-токен на сервері; результат не важливий
      this.http.post(`${this.apiUrl}/logout`, { refreshToken }).subscribe({ error: () => undefined });
    }
    this.clearSession();
    this.router.navigate(['/products']);
  }

  /** Сесію не вдалося оновити (refresh-токен прострочено або акаунт видалено) */
  handleSessionExpired(): void {
    this.clearSession();
    this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url, expired: 1 }
    });
  }

  /** Оновлює збережені дані покупця (після зміни профілю) */
  setCustomer(customer: Customer): void {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
    this.customerSubject.next(customer);
  }

  clearSession(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_KEY);
    this.customerSubject.next(null);
  }

  private storeSession(session: AuthSession): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
    if (session.customer) {
      this.setCustomer(session.customer);
    }
  }

  private readStoredCustomer(): Customer | null {
    try {
      const raw = localStorage.getItem(CUSTOMER_KEY);
      return raw ? (JSON.parse(raw) as Customer) : null;
    } catch {
      return null;
    }
  }
}
