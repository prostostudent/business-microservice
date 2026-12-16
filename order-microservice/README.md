# Business microservice — Замовлення товару (ЛР №2)

Бізнес мікросервіс онлайн-магазину. Node.js + Express.js + MongoDB + RabbitMQ.

Призначення:
- пошук товарів за **назвою, ціною, описом та атрибутами**;
- **замовлення товару(-ів)** з атомарним резервуванням залишків на складі;
- **перегляд замовлень** в особистому кабінеті, скасування нового замовлення;
- **soft delete** замовлень покупця, який видалив свої особисті дані;
- обмін повідомленнями з Користувацьким мікросервісом через RabbitMQ.

## API

Базова адреса: `http://localhost:8082` (усередині мережі Docker: `http://order-service:8800`).

| Метод | Шлях | Авторизація | Опис |
|---|---|---|---|
| GET | `/` | — | Стан сервісу |
| GET | `/products` | — | Пошук товарів |
| GET | `/products/facets` | — | Категорії, атрибути зі значеннями, діапазон цін (для фільтрів) |
| GET | `/products/:id` | — | Картка товару |
| POST | `/orders` | Bearer JWT | Замовлення товару(-ів) |
| GET | `/orders` | Bearer JWT | Замовлення покупця (`?status=&page=&limit=`) |
| GET | `/orders/:id` | Bearer JWT | Деталі замовлення |
| PATCH | `/orders/:id/cancel` | Bearer JWT | Скасування нового замовлення |

JWT видає Користувацький мікросервіс; тут він перевіряється тим самим `JWT_SECRET_KEY`.

### Пошук товарів

`GET /products?q=&name=&description=&minPrice=&maxPrice=&category=&attr=&inStock=&sort=&page=&limit=`

| Параметр | Приклад | Опис |
|---|---|---|
| `q` | `nova` | загальний пошук у назві, описі та значеннях атрибутів |
| `name` | `ноутбук` | частина назви (без урахування регістру) |
| `description` | `шумозаглушення` | частина опису |
| `minPrice`, `maxPrice` | `1000`, `15000` | діапазон ціни, грн |
| `category` | `Навушники` | категорія |
| `attr` | `Колір:Чорний` | атрибут `Назва:Значення`; можна повторювати: `attr=Колір:Чорний&attr=Бренд:Nova` |
| `inStock` | `true` | лише товари в наявності |
| `sort` | `price_asc` | `name_asc`, `name_desc`, `price_asc`, `price_desc`, `newest` |
| `page`, `limit` | `1`, `12` | пагінація |

Відповідь: `{ "items": [...], "total": 24, "page": 1, "limit": 12, "pages": 2 }`.

### Замовлення

```json
POST /orders
Authorization: Bearer <JWT>
{
  "items": [
    { "productId": "665f1c2b3a4d5e6f7a8b9c0d", "quantity": 1 },
    { "productId": "665f1c2b3a4d5e6f7a8b9c0e", "quantity": 2 }
  ],
  "shippingAddress": { "city": "Львів", "street": "вул. Городоцька, 1", "postalCode": "79000" },
  "contactPhone": "+380671234567",
  "comment": "Подзвоніть перед доставкою"
}
```

- Ціни та назви беруться з каталогу, а не від клієнта; сума рахується на сервері.
- Залишок зменшується атомарно (`stock >= quantity`); якщо якогось товару бракує — `409`, а вже
  зарезервовані позиції повертаються на склад.
- Якщо адресу доставки не передано, береться адреса з профілю покупця (копія з подій `customer.*`).

## Soft delete

Після події `customer.deleted` замовлення покупця **не видаляються** з бази: їм встановлюється
`isDeleted: true` і `deletedAt`. Mongoose-плагін `plugins/soft-delete.js` автоматично приховує такі документи
в усіх запитах. Нові (не відправлені) замовлення перед цим скасовуються з поверненням товарів на склад.
Особисті дані в локальній копії покупця стираються, лишається позначка про видалення — запити з ще чинним JWT
видаленого покупця отримують `401`.

Переглянути позначені замовлення в БД:

```bash
docker compose exec app-database mongosh -u order_service -p OrderSvcPwd_2026 order_service \
  --eval 'db.orders.find({ isDeleted: true }, { orderNumber: 1, customerId: 1, deletedAt: 1 })'
```

## Обмін повідомленнями (RabbitMQ)

Topic exchange `shop.events`, власна черга `order-service.events` (прив'язка `customer.*`).

| Напрям | Подія | Дія |
|---|---|---|
| читає | `customer.registered`, `customer.updated` | оновлює локальну копію контактів покупця |
| читає | `customer.logged_in` | фіксує час останнього входу |
| читає | `customer.deleted` | soft delete усіх замовлень покупця |
| публікує | `order.created` | Користувацький сервіс оновлює статистику покупок |
| публікує | `order.cancelled` | Користувацький сервіс зменшує статистику |
| публікує | `orders.soft_deleted` | підтвердження soft delete (кількість замовлень) |

Outbox, publisher confirms, ідемпотентна обробка та dead-letter черга — як у Користувацькому сервісі.

## Каталог товарів

Під час першого запуску порожній каталог заповнюється 24 демонстраційними товарами з `seed/products.json`
(вимикається `SEED_PRODUCTS=false`). Оновити каталог вручну: `docker compose exec node-app npm run seed`.

## Запуск у Docker

```bash
cp .env.example .env            # JWT_SECRET_KEY = як у user-microservice
docker network create shop-network
docker compose up -d --build
```

Зупинка: `docker compose down` (з `-v` — разом із томом бази даних).

Сервіси: `node-app` (контейнер `order-service`, порт 8082) та `app-database` (MongoDB, контейнер `order-db`, порт 27018).
