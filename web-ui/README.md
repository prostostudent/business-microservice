# Web UI — ГаджетМаркет (ЛР №4)

Angular-застосунок онлайн-магазину. Усі запити йдуть **лише до API Gateway** (`http://localhost:8080/api`),
напряму до мікросервісів UI не звертається.

## Запуск

Потрібні Node.js ≥ 24 та запущені бекенд-сервіси (`scripts\start-all.cmd` у корені репозиторію).

```powershell
.\scripts\start-web.cmd   # з кореня репозиторію: npm install (якщо потрібно) + ng serve → http://localhost:4200
```

Або вручну:

```powershell
cd web-ui
npm.cmd install
npm.cmd start      # ng serve --host 0.0.0.0  →  http://localhost:4200
```

Dev-сервер працює у вікні консолі, доки його не зупинити `Ctrl+C`.

Збірка: `npm run build` (результат у `dist/web-ui/browser`).

Адреса шлюзу задається в `src/environments/environment.ts` (`apiUrl`).
Дозволені для CORS адреси UI — змінна `APPLICATION_URL` у `api-gateway/.env`.

### Docker (необов'язково)

```powershell
cd web-ui
docker compose up -d --build   # контейнер web-ui-app, http://localhost:4200 (nginx, порт 4200:80)
```

## Функційність

| Сторінка | Маршрут | Виклики API Gateway |
|---|---|---|
| Каталог: пошук за назвою, описом, ціною, атрибутами, категорією; сортування, пагінація | `/products` | `GET /api/products`, `GET /api/products/facets` |
| Картка товару | `/products/:id` | `GET /api/products/:id` |
| Кошик і оформлення замовлення | `/cart` | `GET /api/customers/me`, `POST /api/orders` |
| Реєстрація покупця | `/register` | `POST /api/auth/register`, `POST /api/auth/login` |
| Вхід у кабінет | `/login` | `POST /api/auth/login` |
| Кабінет: огляд (профіль + статистика + останні замовлення) | `/cabinet/overview` | `GET /api/cabinet` (агрегація у шлюзі) |
| Мої замовлення (фільтр за статусом, пагінація) | `/cabinet/orders` | `GET /api/orders` |
| Деталі та скасування замовлення; імітація доставки: орієнтовний час очікування зі зворотним відліком, автооновлення статусу | `/cabinet/orders/:id` | `GET /api/orders/:id` (кожні 3 с, поки замовлення в дорозі), `PATCH /api/orders/:id/cancel` |
| Зміна особистих даних | `/cabinet/profile` | `GET`, `PUT /api/customers/me` |
| Зміна пароля, видалення особистих даних | `/cabinet/security` | `PUT /api/customers/me/password`, `DELETE /api/customers/me` |
| Вихід | — | `POST /api/auth/logout` |

## JWT і оновлення токена

- Після входу access JWT (15 хв) і refresh-токен зберігаються в `localStorage`.
- `AuthInterceptor` додає `Authorization: Bearer <JWT>` до кожного запиту.
- Якщо шлюз повертає `401` (JWT прострочено), інтерсептор один раз запитує новий токен
  (`POST /api/auth/refresh`) і повторює запит; паралельні запити чекають на одне оновлення.
- Якщо оновити не вдалося (refresh-токен прострочено, обліковий запис видалено) — сесія очищується,
  користувача переадресовано на `/login?expired=1&returnUrl=…`.

## Структура

```
src/app/
├── core/                    # синглтони: моделі, сервіси API, інтерсептор, guards, утиліти
│   ├── guards/auth.guard.ts           # authGuard (кабінет), guestGuard (вхід/реєстрація)
│   ├── interceptors/auth.interceptor.ts
│   ├── models/                        # Customer, Product, Order, Paginated
│   ├── services/                      # auth, customer, product, order, cart, notification
│   └── utils/                         # тексти помилок API, валідатори форм
├── shared/                  # SharedModule: картка товару, пагінація, спінер, пайп статусу
├── catalog/                 # CatalogModule (lazy): список і картка товару
├── cart/                    # CartModule (lazy): кошик і оформлення
├── auth/                    # AuthModule (lazy): вхід, реєстрація
├── cabinet/                 # CabinetModule (lazy, authGuard): огляд, замовлення, профіль, безпека
├── http-errors/             # сторінка 404
├── app.module.ts, app-routing.module.ts, app.component.*
```

Модульна архітектура (NgModule), ліниве завантаження функціональних модулів, реактивні форми
з тими самими правилами валідації, що й у User microservice, вбудований control flow (`@if`, `@for`).
