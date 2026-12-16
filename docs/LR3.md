# Лабораторна робота №3. Створення API Gateway для мікросервісів

**Варіант 4.** Замовлення товарів в онлайн магазині. Сервіс — `api-gateway/`.

## Мета

Створити єдину точку входу, яка приймає всі запити клієнта та проксіює їх до User Service і Business Service.

## Реалізація

```
                 ┌───────────────────────────── API Gateway :8080 ──────────────────────────────┐
 Web UI ─HTTP──▶ │ /api/auth/*, /api/customers/*  ──────────────────▶ user-service:8800          │
 Postman         │ /api/products/*, /api/orders/* ──────────────────▶ order-service:8800         │
                 │ /api/cabinet  ── паралельно ──▶ user-service /customers/me                    │
                 │                              └▶ order-service /orders?limit=5  ──▶ об'єднання │
                 │ /api/health   ── паралельно ──▶ GET / обох сервісів                           │
                 └───────────────────────────────────────────────────────────────────────────────┘
```

- Проксі реалізовано на вбудованому `fetch` (Node.js): метод, шлях, query, тіло (без повторного парсингу) і
  потрібні заголовки передаються мікросервісу, відповідь повертається без змін (`utils/upstream.js`).
- Патерн **API Composition**: `GET /api/cabinet` збирає дані особистого кабінету з двох сервісів одним запитом
  клієнта; за недоступності сервісу замовлень повертається часткова відповідь із попередженням.
- `GET /api/health` — агрегований стан (корисно для моніторингу та тестів).
- Наскрізний `X-Request-Id`, CORS лише для Web UI, тайм-аути (`503`/`504`), заголовки безпеки (helmet).

## Сценарії ініціалізації

- `docker/node/Dockerfile`, `docker/node/Dockerfile.prod` — як у ЛР №1.
- `.env` — `APPLICATION_URL`, `API_PORT`, `NODE_LOCAL_PORT`, `USER_SERVICE_API_URL`, `BUSINESS_SERVICE_API_URL`, `PRODUCTION`.
- `docker-compose.yml` — сервіс `node-app` (контейнер `api-gateway`, порт `8080:8800`) у мережі `shop-network`.
  На відміну від шаблону ЛР, `depends_on: app-database` і змінні `DB_*` прибрано: власної БД шлюз не має.

## Тестування API

Колекція Postman `postman/MWP-Labs.postman_collection.json` з папками `User microservice`,
`Business microservice`, `API Gateway`; кожен метод API має щонайменше один тест. Див. `postman/README.md`.
