# User microservice — Покупець (ЛР №1)

Користувацький мікросервіс онлайн-магазину. Node.js + Express.js + MongoDB + RabbitMQ.

Призначення:
- реєстрація покупця, вхід у кабінет за логіном (email) і паролем, видача **JWT**;
- перегляд і зміна особистих даних, зміна пароля;
- **повне видалення** особистих даних покупця (hard delete);
- надсилання подій для Бізнес мікросервісу в RabbitMQ (`customer.*`);
- читання подій Бізнес мікросервісу з RabbitMQ (`order.*`, `orders.*`).

## API

Базова адреса: `http://localhost:8081` (усередині мережі Docker: `http://user-service:8800`).

| Метод | Шлях | Авторизація | Опис |
|---|---|---|---|
| GET | `/` | — | Стан сервісу (MongoDB, RabbitMQ) |
| POST | `/auth/register` | — | Реєстрація покупця |
| POST | `/auth/login` | — | Вхід, повертає `accessToken` (JWT) і `refreshToken` |
| POST | `/auth/refresh` | — | Новий JWT за `refreshToken` (коли термін дії JWT минув) |
| POST | `/auth/logout` | — | Анулювання `refreshToken` |
| GET | `/customers/me` | Bearer JWT | Особисті дані та статистика покупок |
| PUT | `/customers/me` | Bearer JWT | Зміна особистих даних |
| PUT | `/customers/me/password` | Bearer JWT | Зміна пароля |
| DELETE | `/customers/me` | Bearer JWT | Повне видалення даних покупця |
| GET | `/admin/customers/:id` | `X-Admin-Key` | Службовий звіт: що зберігається про покупця в БД (демонстрація hard delete) |

**Повне видалення (hard delete)** стирає документ покупця, усі його refresh-токени та особисті дані в подіях
outbox: уже надіслані події покупця видаляються, у ще не надісланих лишається тільки його id. Потім публікується
`customer.deleted` — Бізнес мікросервіс виконує soft delete замовлень.

Службовий звіт `/admin/customers/:id` захищений ключем `ADMIN_API_KEY` (заголовок `X-Admin-Key`; порожній
ключ вимикає звіт) і недоступний через API Gateway. Відповідь після видалення:
`{ "customer": null, "refreshTokens": 0, "outboxEvents": [{ "routingKey": "customer.deleted", "personalData": [] }], ... }`.
Демонстрація в Postman — папка `Delete personal data (hard + soft delete)`.

Приклад реєстрації:

```json
POST /auth/register
{
  "email": "olena@example.com",
  "password": "Secret123",
  "firstName": "Олена",
  "lastName": "Коваленко",
  "phone": "+380671234567",
  "address": { "city": "Львів", "street": "вул. Степана Бандери, 12", "postalCode": "79013" }
}
```

Вхід повертає:

```json
{
  "tokenType": "Bearer",
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 900,
  "refreshToken": "q1w2e3...",
  "customer": { "id": "...", "email": "olena@example.com", "...": "..." }
}
```

Помилки мають єдиний формат: `{ "status": 422, "message": "...", "errors": [{ "field": "email", "message": "..." }] }`.

## JWT

- Access-токен підписується алгоритмом HS256 секретом `JWT_SECRET_KEY`, живе `JWT_ACCESS_EXPIRES_IN` (15 хв).
  У полі `sub` — id покупця, також є `email` і `name`.
- Бізнес мікросервіс перевіряє токен тим самим секретом, тому `JWT_SECRET_KEY` має збігатися в обох сервісах.
- Refresh-токен (7 днів) — випадковий рядок; у БД зберігається лише його SHA-256 хеш.
  Під час `/auth/refresh` старий токен видаляється і видається нова пара (ротація).

## Обмін повідомленнями (RabbitMQ)

Topic exchange `shop.events`, власна черга `user-service.events`.

| Напрям | Подія (routing key) | Дані |
|---|---|---|
| публікує | `customer.registered` | id, email, ім'я, телефон, адреса |
| публікує | `customer.updated` | ті самі поля після зміни |
| публікує | `customer.logged_in` | id, email, час входу |
| публікує | `customer.deleted` | id покупця → soft delete замовлень у Бізнес сервісі |
| читає | `order.created` | +1 до кількості замовлень і суми покупок у профілі |
| читає | `order.cancelled` | −1 до кількості замовлень і суми покупок |
| читає | `orders.soft_deleted` | підтвердження soft delete замовлень (лог) |

Надійність:
- **Outbox**: подія спершу записується в колекцію `outbox_events`, фоновий процес надсилає її з
  publisher confirms. Якщо RabbitMQ недоступний, подія буде надіслана після відновлення з'єднання.
- **Ідемпотентність**: id оброблених вхідних подій зберігаються в `processed_events`, повтори ігноруються.
- Повідомлення, які не вдалося обробити двічі, потрапляють у чергу `shop.events.dead-letters`.

## Запуск у Docker

```bash
cp .env.example .env            # або scripts/setup-env.ps1 у корені репозиторію
docker network create shop-network
docker compose up -d --build
docker compose logs -f node-app
```

Зупинка: `docker compose down` (з `-v` — разом із томом бази даних).

Сервіси docker-compose: `node-app` (контейнер `user-service`) та `app-database` (MongoDB, контейнер `user-db`).
Продакшн-збірка: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`.

## Локальний запуск без Docker

Потрібні MongoDB і RabbitMQ на localhost. У `.env` вкажіть `DB_HOST=localhost`, `RABBITMQ_HOST=localhost`
(і `DB_USER`/`DB_PASSWORD` порожніми, якщо MongoDB без автентифікації), потім:

```bash
npm install
npm run devstart
```
