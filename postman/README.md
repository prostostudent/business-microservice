# Тестування API (Postman)

Колекція `MWP-Labs.postman_collection.json` має структуру, яку вимагає опис завдань:

```
MWP-Labs
├── User microservice      (20 запитів, http://localhost:8081)
├── Business microservice  (24 запити, http://localhost:8082)
├── API Gateway            (20 запитів, http://localhost:8080/api)
└── Delete personal data (hard + soft delete)   (14 запитів, сервіси напряму)
```

Кожен метод API кожного мікросервісу має щонайменше один тест (`pm.test`): перевіряється статус-код і вміст
відповіді, а також негативні сценарії (422 — невалідні дані, 401 — без токена/після видалення, 404, 409).
Запити в кожній папці утворюють сценарій: реєстрація → вхід → дії в кабінеті → видалення облікового запису.
Кожен запуск створює нового покупця з унікальним email, тож колекцію можна запускати повторно.

## Запуск

1. Запустіть сервіси: `.\scripts\start-all.cmd` (або `start-all.sh`).
2. Postman → Import → `MWP-Labs.postman_collection.json` → Run collection.

Або з командного рядка (Newman):

```bash
npx newman run postman/MWP-Labs.postman_collection.json
```

Окрема папка (наприклад, для демонстрації однієї лабораторної):

```bash
npx newman run postman/MWP-Labs.postman_collection.json --folder "User microservice"
npx newman run postman/MWP-Labs.postman_collection.json --folder "Business microservice"
npx newman run postman/MWP-Labs.postman_collection.json --folder "API Gateway"
npx newman run postman/MWP-Labs.postman_collection.json --folder "Delete personal data (hard + soft delete)"
```

Папки незалежні: папка `Business microservice` сама реєструє покупця через User microservice.

## Демонстрація видалення особистих даних

Папка **Delete personal data (hard + soft delete)** показує вимогу варіанту «до → видалення → після»
для одного покупця:

| Крок | Що перевіряється |
|---|---|
| Setup | реєстрація, вхід, 2 замовлення |
| `Service endpoint without X-Admin-Key (401)` | службові звіти захищені ключем |
| `BEFORE — User DB` | документ покупця з особистими даними, refresh-токен, події outbox з особистими даними |
| `BEFORE — Business DB` | 2 замовлення, не видалені й видимі через API; копія контактів покупця |
| `DELETE personal data` | `DELETE /customers/me` |
| `AFTER — User DB: nothing left (hard delete)` | документа покупця немає, refresh-токенів 0, жодна подія outbox не містить особистих даних |
| `AFTER — login with deleted account (401)` | увійти вже неможливо |
| `AFTER — Business DB: orders kept with isDeleted (soft delete)` | замовлення **лишились** у БД (2), усі `isDeleted: true` + `deletedAt`, через API не видно (0); не доставлені скасовано; копію контактів очищено |
| `AFTER — stock returned for cancelled orders` | товари скасованих замовлень повернулись на склад |
| `AFTER — orders with still-valid JWT (401)` | замовлення видаленого покупця недоступні навіть з ще чинним JWT |

Стан баз показують **службові звіти** (лише напряму в сервісах, через API Gateway недоступні):

- `GET {{userServiceUrl}}/admin/customers/:id` — що зберігається про покупця в БД User microservice;
- `GET {{businessServiceUrl}}/admin/customers/:id/orders` — замовлення покупця разом із soft-deleted
  та копія його контактів у БД Business microservice.

Обидва вимагають заголовок `X-Admin-Key` = змінна колекції `adminApiKey` (`ADMIN_API_KEY` у `.env` сервісів;
`scripts/setup-env.ps1` дописує її в уже наявні `.env`). Відкрийте ці запити в Postman, щоб показати
JSON-відповідь до і після видалення.

Адреси сервісів задано змінними колекції `userServiceUrl`, `businessServiceUrl`, `gatewayUrl`;
ключ службових звітів — `adminApiKey`.
Кілька запитів навмисно чекають 1,5–3 с: вони перевіряють результат асинхронної обробки подій RabbitMQ
(статистика покупок після `order.created`, soft delete після `customer.deleted`).
