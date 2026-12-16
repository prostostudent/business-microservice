import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from '@angular/common/http';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

const AUTH_ENDPOINTS = /\/auth\/(login|register|refresh|logout)$/;

/**
 * Додає до запитів до API Gateway заголовок "Authorization: Bearer <JWT>".
 * Якщо сервер відповів 401 (час дії токена вичерпано) — один раз запитує новий токен
 * через refresh-токен і повторює запит; якщо оновити не вдалося — сесію завершено.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!request.url.startsWith(environment.apiUrl)) {
      return next.handle(request);
    }

    const isAuthEndpoint = AUTH_ENDPOINTS.test(request.url);
    const token = this.auth.accessToken;
    const authorized = token && !isAuthEndpoint ? this.withToken(request, token) : request;

    return next.handle(authorized).pipe(
      catchError((error: unknown) => {
        const unauthorized = error instanceof HttpErrorResponse && error.status === 401;
        if (!unauthorized || isAuthEndpoint || !this.auth.isAuthenticated) {
          return throwError(() => error);
        }

        if (!this.auth.refreshToken) {
          this.auth.handleSessionExpired();
          return throwError(() => error);
        }

        return this.auth.refresh().pipe(
          switchMap(newToken => next.handle(this.withToken(request, newToken))),
          catchError((refreshError: unknown) => {
            this.auth.handleSessionExpired();
            return throwError(() => refreshError);
          })
        );
      })
    );
  }

  private withToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
}
