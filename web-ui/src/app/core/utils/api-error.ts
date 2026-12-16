import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody } from '../models/api.model';

const STATUS_MESSAGES: Record<number, string> = {
  0: 'Сервер недоступний. Перевірте, що API Gateway запущено (http://localhost:8080).',
  401: 'Потрібно увійти в обліковий запис.',
  403: 'Доступ заборонено.',
  404: 'Не знайдено.',
  503: 'Сервіс тимчасово недоступний. Спробуйте пізніше.',
  504: 'Сервіс не відповідає. Спробуйте пізніше.'
};

/** Текст помилки для показу користувачу */
export function getErrorMessage(error: unknown, fallback = 'Сталася помилка. Спробуйте ще раз.'): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<ApiErrorBody> | null;
    if (error.status !== 0 && body && typeof body.message === 'string') {
      const details = body.errors?.map(item => item.message).join('; ');
      return details ? `${body.message}: ${details}` : body.message;
    }
    return STATUS_MESSAGES[error.status] ?? fallback;
  }
  return fallback;
}
