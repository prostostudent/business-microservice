# API Gateway (ЛР №3)

Єдина точка входу для Web UI. Node.js + Express.js, без власної БД.
Приймає зовнішні запити на `http://localhost:8080/api` і перенаправляє їх до мікросервісів.

## Маршрутизація

| Запит до шлюзу | Куди передається |
|---|---|
| `/api/auth/*` | User microservice `http://user-service:8800/auth/*` |
| `/api/customers/*` | User microservice `http://user-service:8800/customers/*` |
| `/api/products/*` | Business microservice `http://order-service:8800/products/*` |
| `/api/orders/*` | Business microservice `http://order-service:8800/orders/*` |
| `GET /api` | опис маршрутів шлюзу |
| `GET /api/health` | агрегований стан шлюзу та обох мікросервісів |
| `GET /api/cabinet` | **агрегація**: профіль покупця + 5 останніх замовлень одним запитом |

Шлюз передає метод, шлях, query-параметри, тіло запиту та заголовки `Authorization`, `Content-Type`,
`Accept`; повертає статус і тіло відповіді мікросервісу без змін. JWT перевіряють самі мікросервіси.

Додатково:
- **CORS** — доступ лише з адрес `APPLICATION_URL` (Web UI `http://localhost:4200`);
- **X-Request-Id** — кожен запит отримує ідентифікатор, який передається мікросервісам і повертається клієнту;
- **тайм-аути** — `504`, якщо мікросервіс не відповів за `PROXY_TIMEOUT_MS`; `503`, якщо він недоступний;
- **часткова відповідь** — якщо сервіс замовлень недоступний, `/api/cabinet` повертає профіль і попередження;
- заголовки безпеки (helmet).

## Змінні оточення

| Змінна | Значення за замовчуванням | Опис |
|---|---|---|
| `APPLICATION_URL` | `http://localhost:4200` | дозволені CORS-адреси (через кому) |
| `API_PORT` / `NODE_LOCAL_PORT` | `8800` / `8080` | порт у контейнері / на хості |
| `USER_SERVICE_API_URL` | `http://user-service:8800` | адреса User microservice |
| `BUSINESS_SERVICE_API_URL` | `http://order-service:8800` | адреса Business microservice |
| `PROXY_TIMEOUT_MS`, `HEALTH_TIMEOUT_MS` | `10000`, `3000` | тайм-аути, мс |

## Запуск у Docker

```bash
cp .env.example .env
docker network create shop-network
docker compose up -d --build
```

Зупинка: `docker compose down`.

Шлюз звертається до мікросервісів за іменами контейнерів (`user-service`, `order-service`) у спільній мережі
`shop-network`, тому спершу мають бути запущені `user-microservice` і `order-microservice`.

Локально без Docker: у `.env` вкажіть `USER_SERVICE_API_URL=http://localhost:8081`,
`BUSINESS_SERVICE_API_URL=http://localhost:8082`, потім `npm install && npm run devstart`.
