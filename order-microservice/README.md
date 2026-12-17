# Business microservice — Замовлення товару (ЛР №2)

Бізнес мікросервіс онлайн-магазину. Node.js + Express.js + MongoDB + RabbitMQ.

Призначення:
- пошук товарів за **назвою, ціною, описом та атрибутами**;
- **замовлення товару(-ів)** з атомарним резервуванням залишків на складі;
- **перегляд замовлень** в особистому кабінеті, скасування нового замовлення;
- **імітація доставки** з випадковим часом 30 с – 2 хв та орієнтовним часом очікування;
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
| GET | `/admin/customers/:customerId/orders` | `X-Admin-Key` | Службовий звіт: замовлення покупця в БД разом із soft-deleted (демонстрація soft delete) |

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

### Імітація доставки

Продавця в системі немає, тому доставку імітує сам сервіс (`services/delivery.service.js`):

- під час оформлення кожне замовлення отримує **випадковий час доставки від 30 с до 2 хв**
  (`DELIVERY_MIN_SEC` / `DELIVERY_MAX_SEC`) і розклад етапів:
  через 1/3 часу — `processing` (комплектується), через 2/3 — `shipped` (у дорозі), наприкінці — `delivered`;
- фоновий процес кожні `DELIVERY_TICK_MS` (2 с) переводить замовлення, яким настав час, на наступний етап
  і додає запис в історію статусів. Розклад зберігається в MongoDB, тож переживає перезапуск сервісу;
- скасувати можна лише поки замовлення `new` (перша третина часу). Скасування й зміна статусу
  атомарні: виграє та операція, що відбулася раніше;
- якщо покупець видалив обліковий запис, ще не доставлені замовлення скасовуються, товар повертається на склад;
- вимкнути імітацію: `DELIVERY_SIMULATION=false`.

Орієнтовний час очікування повертається в кожному замовленні:

```json
"delivery": {
  "durationSec": 84,
  "estimatedAt": "2026-12-17T10:01:24.000Z",
  "remainingSec": 61,
  "deliveredAt": null,
  "plan": [
    { "status": "processing", "at": "2026-12-17T10:00:28.000Z" },
    { "status": "shipped", "at": "2026-12-17T10:00:56.000Z" },
    { "status": "delivered", "at": "2026-12-17T10:01:24.000Z" }
  ]
}
```

`remainingSec` — скільки секунд лишилось на момент відповіді (`0` — доставлено, `null` — скасовано);
відповідь `POST /orders` містить його й у повідомленні: «Орієнтовна доставка через ≈ 1 хв 24 с».

## Soft delete

Після події `customer.deleted` замовлення покупця **не видаляються** з бази: їм встановлюється
`isDeleted: true` і `deletedAt`. Mongoose-плагін `plugins/soft-delete.js` автоматично приховує такі документи
в усіх запитах. Ще не доставлені замовлення (`new`, `processing`, `shipped`) перед цим скасовуються
з поверненням товарів на склад; доставлені лишаються доставленими — товар уже продано.
Особисті дані в локальній копії покупця стираються, лишається позначка про видалення — запити з ще чинним JWT
видаленого покупця отримують `401`.

Службовий звіт `GET /admin/customers/:customerId/orders` (заголовок `X-Admin-Key` = `ADMIN_API_KEY`;
через API Gateway недоступний) показує «сирий» стан: усі замовлення з `isDeleted`/`deletedAt`,
`summary: { ordersInDatabase, softDeleted, visibleThroughApi }` і копію контактів покупця.
Після видалення покупця: `ordersInDatabase: 2, softDeleted: 2, visibleThroughApi: 0`.
Демонстрація в Postman — папка `Delete personal data (hard + soft delete)`.

Переглянути позначені замовлення в БД напряму:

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
(вимикається `SEED_PRODUCTS=false`). Оновити каталог і повернути залишки до початкових вручну:
`docker compose exec node-app npm run seed`.

### Імітація постачальника (поповнення складу)

Щоб демонстраційний каталог не вичерпувався, склад поповнюється автоматично (`services/restock.service.js`):

- коли залишок товару стає `0`, через випадкові **30 с – 2 хв** (`RESTOCK_MIN_SEC` / `RESTOCK_MAX_SEC`)
  надходить **1 одиниця**, далі — по 1 одиниці через нові випадкові проміжки, доки залишок не повернеться
  до початкового (`initialStock`, береться з сиду);
- час наступної поставки зберігається в товарі (`restock.nextAt`), фоновий процес перевіряє склад
  кожні `RESTOCK_TICK_MS` (2 с); оновлення залишку атомарне й не конфліктує з резервуванням;
- у відповіді товару: `initialStock` і `restock: { nextAt, remainingSec, quantity }` (або `null`);
  Web UI показує в картці «Очікується поставка ≈ 52 с»;
- вимкнути: `RESTOCK_SIMULATION=false`.

## Запуск у Docker

```bash
cp .env.example .env            # JWT_SECRET_KEY = як у user-microservice
docker network create shop-network
docker compose up -d --build
```

Зупинка: `docker compose down` (з `-v` — разом із томом бази даних).

Сервіси: `node-app` (контейнер `order-service`, порт 8082) та `app-database` (MongoDB, контейнер `order-db`, порт 27018).
