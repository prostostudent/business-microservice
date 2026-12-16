# Messaging queue service — RabbitMQ (ЛР №2)

Конфігурація Docker Compose для брокера повідомлень, через який обмінюються даними
Користувацький (`user-microservice`) та Бізнес (`order-microservice`) мікросервіси.

## Запуск

```bash
cp .env.example .env
docker network create shop-network
docker compose up -d
```

Зупинка: `docker compose down` (з `-v` — разом із томом `rabbitmq_data`).

- AMQP: `amqp://shop:ShopMqPwd_2026@localhost:5672` (з контейнерів — `shop-rabbitmq:5672`)
- Веб-інтерфейс: http://localhost:15672 (логін і пароль — `RABBITMQ_USERNAME` / `RABBITMQ_PASSWORD`)

## Топологія

Мікросервіси самі створюють потрібні об'єкти під час підключення:

```
                      ┌──────────────────────── shop.events (topic) ────────────────────────┐
user-service ──publish customer.*──▶                                                         │
order-service ─publish order.*, orders.*──▶                                                  │
                      │   customer.*  ──▶ order-service.events ──▶ order-service (consumer)   │
                      │   order.*, orders.* ──▶ user-service.events ──▶ user-service (consumer)│
                      └─────────────────────────────────────────────────────────────────────┘
повідомлення, які не вдалося обробити двічі ──▶ shop.events.dlx (fanout) ──▶ shop.events.dead-letters
```

Формат повідомлення (JSON, persistent):

```json
{
  "id": "1f0b6a5e-...",
  "type": "customer.deleted",
  "source": "user-service",
  "occurredAt": "2026-12-16T18:00:00.000Z",
  "data": { "customerId": "6760...", "deletedAt": "2026-12-16T18:00:00.000Z" }
}
```

## Примітки

- У шаблоні ЛР використано образ `bitnami/rabbitmq`. Bitnami з 2025 року не публікує оновлення своїх
  образів у безплатному каталозі Docker Hub (старі перенесено до `bitnamilegacy`), тому взято офіційний образ
  `rabbitmq:4-management`. Змінні `RABBITMQ_USERNAME`/`RABBITMQ_PASSWORD`/`RABBITMQ_VHOST` з шаблону
  передаються в `RABBITMQ_DEFAULT_USER`/`RABBITMQ_DEFAULT_PASS`/`RABBITMQ_DEFAULT_VHOST`.
- Користувач `guest` у RabbitMQ може підключатися лише з localhost, тому для мікросервісів створюється
  окремий користувач (`shop`).
- Окрім порту веб-інтерфейсу 15672 відкрито й порт AMQP 5672 — для локального запуску сервісів без Docker.
