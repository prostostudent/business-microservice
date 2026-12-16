/** Список з пагінацією (товари, замовлення) */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

/** Формат помилок мікросервісів */
export interface ApiErrorBody {
  status: number;
  message: string;
  errors?: { field: string; message: string }[];
}
