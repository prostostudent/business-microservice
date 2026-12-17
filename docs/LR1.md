# Лабораторна робота №1. Створення мікросервісу користувача

**Варіант 4.** Замовлення товарів в онлайн магазині.
Користувацький мікросервіс — **Покупець** (`user-microservice/`).

## Мета

Реалізувати сервіс авторизації покупця за логіном і паролем з видачею JWT, який обмінюється
повідомленнями з Бізнес мікросервісом через RabbitMQ.

## Реалізована функційність

| Вимога варіанту | Реалізація |
|---|---|
| реєстрація покупця | `POST /auth/register` — валідація email, пароля (≥ 8 символів, літера + цифра), імені, телефону, адреси; пароль зберігається як bcrypt-хеш |
| вхід покупця у кабінет | `POST /auth/login` → `accessToken` (JWT, 15 хв) + `refreshToken` (7 днів); `POST /auth/refresh` — новий токен, коли час дії JWT вичерпано; `POST /auth/logout` |
| зміна особистих даних | `GET/PUT /customers/me`, `PUT /customers/me/password` |
| видалення особистих даних (повне) | `DELETE /customers/me` — hard delete документа покупця, його refresh-токенів та особистих даних у подіях outbox; подія `customer.deleted` для Бізнес мікросервісу; перевірка — службовий звіт `GET /admin/customers/:id` і папка Postman `Delete personal data` |
| надсилання повідомлень до RabbitMQ | події `customer.registered`, `customer.updated`, `customer.logged_in`, `customer.deleted` (outbox + publisher confirms) |
| зчитування повідомлень з RabbitMQ | черга `user-service.events`: `order.created`, `order.cancelled` (статистика покупок у профілі), `orders.soft_deleted` |

## Структура сервісу

```
user-microservice/
├── server.js                 # точка входу: MongoDB → RabbitMQ → HTTP
├── app.js                    # Express-застосунок
├── config/index.js           # змінні оточення
├── db.js                     # підключення до MongoDB з повторними спробами
├── models/                   # Customer, RefreshToken, OutboxEvent, ProcessedEvent
├── validators/               # правила express-validator
├── middlewares/              # auth (JWT), validate, error, not-found
├── controllers/, routes/     # HTTP-рівень
├── services/                 # бізнес-логіка: auth, customer, token
├── messaging/                # RabbitMQ: broker, outbox, events, handlers
└── docker/                   # Dockerfile, Dockerfile.prod, mongo-init.js
```

## Сценарії ініціалізації (Docker)

- `docker/node/Dockerfile` — образ `node:24-alpine`, запуск через nodemon (розробка);
  `docker/node/Dockerfile.prod` — `npm ci --omit=dev`, `node server.js`.
- `docker-compose.yml` — сервіси `node-app` і `app-database` (MongoDB 8), зв'язані через `depends_on`
  з перевіркою стану (`healthcheck`); томи `db` і `node_modules`; спільна мережа `shop-network`.
- `docker/mongodb/entrypoint/mongo-init.js` — створює користувача БД з правами `readWrite`.
- `.env.example` — шаблон змінних оточення (БД, JWT, RabbitMQ).

Примітка щодо версій: у шаблоні ЛР використано `node:18-alpine`, але Node.js 18 більше не підтримується
(EOL — квітень 2025), тому взято поточну LTS-версію `node:24-alpine`.

## Запуск

```bash
cp .env.example .env
docker network create shop-network
docker compose up -d --build
```

Перевірка: `GET http://localhost:8081/` → `{ "service": "user-service", "status": "ok", ... }`.
