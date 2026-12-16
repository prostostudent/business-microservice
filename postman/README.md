# Тестування API (Postman)

Колекція `MWP-Labs.postman_collection.json` має структуру, яку вимагає опис завдань:

```
MWP-Labs
├── User microservice      (20 запитів, http://localhost:8081)
├── Business microservice  (24 запити, http://localhost:8082)
└── API Gateway            (20 запитів, http://localhost:8080/api)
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
```

Папки незалежні: папка `Business microservice` сама реєструє покупця через User microservice.

Адреси сервісів задано змінними колекції `userServiceUrl`, `businessServiceUrl`, `gatewayUrl`.
Кілька запитів навмисно чекають 1,5–3 с: вони перевіряють результат асинхронної обробки подій RabbitMQ
(статистика покупок після `order.created`, soft delete після `customer.deleted`).
