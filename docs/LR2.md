# Лабораторна робота №2. Створення бізнес мікросервісу

**Варіант 4.** Замовлення товарів в онлайн магазині.
Бізнес мікросервіс — **Замовлення товару** (`order-microservice/`),
мікросервіс обміну повідомленнями — RabbitMQ (`messaging-queue-service/`).

## Мета

Реалізувати бізнес-функційність варіанту в окремому мікросервісі з власною БД та налаштувати
обмін повідомленнями з Користувацьким мікросервісом через RabbitMQ.

## Реалізована функційність

| Вимога варіанту | Реалізація |
|---|---|
| пошук товарів за назвою, ціною, описом та атрибутами | `GET /products` з параметрами `q`, `name`, `description`, `minPrice`/`maxPrice`, `attr=Назва:Значення` (+ `category`, `inStock`, сортування, пагінація); `GET /products/facets` — значення для фільтрів |
| замовлення товару(-ів) | `POST /orders` — кілька позицій, ціни з каталогу, атомарне резервування залишків з компенсацією, адреса доставки з запиту або з профілю |
| перегляд замовлень в особистому кабінеті | `GET /orders`, `GET /orders/:id`; додатково `PATCH /orders/:id/cancel` |
| (додатково) імітація постачальника | товар, що закінчився, поповнюється по 1 шт. через випадкові 30 с – 2 хв до початкового залишку; поле `restock` (час наступної поставки) у відповіді товару |
| (додатково) імітація доставки | кожне замовлення отримує випадковий час доставки 30 с – 2 хв; фоновий процес змінює статус `new → processing → shipped → delivered`; поле `delivery` (орієнтовний час, `remainingSec`, розклад етапів) у кожній відповіді |
| soft delete замовлень видаленого покупця | обробник події `customer.deleted`: `isDeleted: true`, `deletedAt`; плагін `plugins/soft-delete.js` приховує такі документи в усіх запитах; перевірка — службовий звіт `GET /admin/customers/:id/orders` і папка Postman `Delete personal data` |
| надсилання повідомлень до RabbitMQ | `order.created`, `order.cancelled`, `orders.soft_deleted` |
| зчитування повідомлень з RabbitMQ | черга `order-service.events`: `customer.registered`, `customer.updated`, `customer.logged_in`, `customer.deleted` |

## Взаємодія сервісів через RabbitMQ

```
 Покупець видаляє акаунт
        │
        ▼
 user-service: DELETE /customers/me
   ├─ hard delete документа customers + refresh_tokens
   └─ outbox → publish customer.deleted ──────────────┐
                                                     ▼
                                   exchange shop.events (topic)
                                                     │ customer.*
                                                     ▼
                                   queue order-service.events
                                                     │
 order-service: обробник customer.deleted ◀──────────┘
   ├─ знеособлення копії покупця (позначка isDeleted)
   ├─ скасування нових замовлень, повернення товарів на склад
   ├─ soft delete усіх замовлень (isDeleted = true)
   └─ publish orders.soft_deleted ──▶ user-service.events ──▶ лог у user-service
```

Аналогічно `order.created` / `order.cancelled` оновлюють статистику покупок у профілі покупця, а
`customer.registered` / `customer.updated` — локальну копію контактів у сервісі замовлень
(принцип «одна база даних на сервіс»: сервіси не читають чужі БД).

Надійність обміну:
- **Transactional outbox** — подія спершу зберігається в БД сервісу, тож не губиться, якщо RabbitMQ недоступний;
- **publisher confirms** — подія позначається надісланою лише після підтвердження брокером;
- **ідемпотентні споживачі** — повторно доставлені події (за `id`) не обробляються вдруге;
- **dead-letter черга** — повідомлення, які двічі не вдалося обробити, не блокують чергу;
- автоматичне перепідключення до RabbitMQ (опція `recovery` бібліотеки amqplib).

## Сценарії ініціалізації

- Бізнес сервіс: ті самі сценарії, що й у ЛР №1 (`docker/node/Dockerfile`, `Dockerfile.prod`,
  `docker/mongodb/entrypoint/mongo-init.js`, `docker-compose.yml` з `node-app` та `app-database`).
- RabbitMQ: окремий `messaging-queue-service/docker-compose.yml` (сервіс `app-queue-message`, том `rabbitmq_data`).
- Змінні RabbitMQ (`RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USERNAME`, `RABBITMQ_PASSWORD`, `RABBITMQ_VHOST`)
  додано в `.env` обох мікросервісів.

## Запуск

```bash
.\scripts\start-all.cmd      # або ./scripts/start-all.sh
```

або вручну в порядку: `messaging-queue-service` → `user-microservice` → `order-microservice`.
