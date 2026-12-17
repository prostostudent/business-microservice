# Сценарій демонстрації ЛР №1–№4

Кожну лабораторну можна показати окремо: сервіси запускаються по черзі, і після кожного кроку
видно, що саме додала ця лабораторна. Команди — для PowerShell, з кореня репозиторію.
Потрібні Docker Desktop (запущений) і Node.js ≥ 24.

Стан коду після кожної лабораторної позначено git-тегами `lab1` … `lab4`
(GitHub Desktop → History або `git log --oneline --decorate`).

## Підготовка (один раз)

Відкрийте **новий** термінал PowerShell (після встановлення Docker Desktop), перейдіть у корінь репозиторію:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass   # дозволити .ps1 лише в цьому вікні
.\scripts\setup-env.ps1                 # .env для всіх сервісів, спільний JWT_SECRET_KEY
docker network create shop-network      # спільна мережа (якщо вже існує — помилку можна ігнорувати)
```

---

## ЛР №1 — User microservice (Покупець)

**Що показати:** окремий сервіс Node.js + MongoDB у Docker, реєстрація/вхід із JWT, зміна та повне
видалення особистих даних, надсилання і читання повідомлень RabbitMQ.

```powershell
cd messaging-queue-service; docker compose up -d; cd ..
cd user-microservice; docker compose up -d --build; docker compose ps; cd ..
```

1. http://localhost:8081 — стан сервісу: `"database": "up", "broker": "up"`.
2. Сценарії ініціалізації: `user-microservice/.env.example`, `docker-compose.yml` (сервіси `node-app` і
   `app-database`, томи `db` і `node_modules`), `docker/node/Dockerfile`, `docker/mongodb/entrypoint/mongo-init.js`.
3. Postman → папка **User microservice** → Run (або з командного рядка):
   ```powershell
   npx newman run postman/MWP-Labs.postman_collection.json --folder "User microservice"
   ```
   Показати відповідь `Login`: `accessToken` (JWT, 15 хв), `refreshToken`; запит `Refresh token` — новий JWT
   за refresh-токеном (так клієнт замінює прострочений); `Delete account` → `Login — after delete (401)`.
4. Повне видалення даних (покупця немає в базі):
   ```powershell
   docker exec user-db mongosh -u user_service -p UserSvcPwd_2026 user_service --quiet --eval "db.customers.find({}, { email: 1 }).toArray()"
   ```
5. Надсилання повідомлень у RabbitMQ — події в outbox з часом публікації:
   ```powershell
   docker exec user-db mongosh -u user_service -p UserSvcPwd_2026 user_service --quiet --eval "db.outbox_events.find({}, { routingKey: 1, publishedAt: 1 }).toArray()"
   ```
   RabbitMQ Management http://localhost:15672 (`shop` / `ShopMqPwd_2026`): exchange `shop.events`,
   черга `user-service.events` зі споживачем (читає `order.*`, `orders.*` від Бізнес мікросервісу).

## ЛР №2 — Business microservice (Замовлення товару) + RabbitMQ

**Що показати:** пошук товарів, замовлення, перегляд замовлень, обмін подіями між сервісами, soft delete.

```powershell
cd order-microservice; docker compose up -d --build; docker compose ps; cd ..
```

1. http://localhost:8082 — стан; http://localhost:8082/products — 24 демонстраційні товари.
2. Сценарії ініціалізації: `order-microservice/.env.example`, `docker-compose.yml`;
   `messaging-queue-service/docker-compose.yml` і `.env.example` (сервіс `app-queue-message`, том `rabbitmq_data`).
3. Postman → папка **Business microservice** → Run:
   ```powershell
   npx newman run postman/MWP-Labs.postman_collection.json --folder "Business microservice"
   ```
   Пошук за назвою, ціною, описом, атрибутами (`attr=Колір:Чорний&attr=Бренд:Nova`), замовлення кількох
   товарів, список і деталі замовлень, скасування.
4. RabbitMQ Management → Queues: `order-service.events` (прив'язки `customer.*`), `user-service.events`
   (`order.*`, `orders.*`), `shop.events.dead-letters`; на вкладці Overview — графік повідомлень.
5. Читання повідомлень обома сервісами:
   ```powershell
   docker logs order-service 2>&1 | Select-String "\[amq\]"
   docker logs user-service 2>&1 | Select-String "\[amq\]"
   ```
   `processed customer.registered …`, `processed order.created …`,
   `customer … deleted: N order(s) soft-deleted`.
6. **Soft delete:** після кроку `Setup — delete customer` покупця немає в User microservice, а його замовлення
   лишились у базі Бізнес мікросервісу з позначкою видалення (через API вони вже недоступні — `401`):
   ```powershell
   docker exec order-db mongosh -u order_service -p OrderSvcPwd_2026 order_service --quiet --eval "db.orders.find({ isDeleted: true }, { orderNumber: 1, customerId: 1, deletedAt: 1 }).toArray()"
   ```

## ЛР №3 — API Gateway

**Що показати:** єдина точка входу `/api`, проксування до обох сервісів, агрегація.

```powershell
cd api-gateway; docker compose up -d --build; cd ..
```

1. http://localhost:8080/api — перелік маршрутів; http://localhost:8080/api/health — стан обох сервісів.
2. Postman → папка **API Gateway** → Run (або вся колекція одразу):
   ```powershell
   npx newman run postman/MWP-Labs.postman_collection.json --folder "API Gateway"
   npx newman run postman/MWP-Labs.postman_collection.json
   ```
   `Cabinet` — профіль (User microservice) + останні замовлення (Business microservice) одним запитом;
   статистика покупок оновлена подією `order.created`.
3. Стійкість: зупинити сервіс замовлень і показати часткову відповідь:
   ```powershell
   docker stop order-service
   ```
   `/api/health` → `503 degraded`; `/api/cabinet` → профіль + попередження. Потім `docker start order-service`.
4. Наскрізний `X-Request-Id`: заголовок у відповіді шлюзу і той самий id у `docker logs api-gateway`.

## ЛР №4 — Web UI (Angular)

```powershell
.\scripts\start-web.cmd   # http://localhost:4200 (або: cd web-ui; npm.cmd install; npm.cmd start)
```

Сценарій у браузері (DevTools → Network відкрито — усі запити йдуть лише на `localhost:8080/api`):

1. **Каталог:** пошук за назвою/описом, діапазон цін, атрибути (Бренд, Колір, Пам'ять…), сортування, сторінки.
2. **Картка товару** → «Додати до кошика».
3. **Реєстрація** → автоматичний вхід → кабінет.
4. **Кошик** → адреса з профілю → «Підтвердити замовлення» → сторінка замовлення.
5. **Кабінет:** огляд (статистика), «Мої замовлення» (фільтр за статусом), скасування замовлення.
   **Імітація доставки:** на сторінці замовлення — орієнтовний час очікування зі зворотним відліком
   (випадково 30 с – 2 хв) і заплановані етапи; статус сам змінюється «Нове → Обробляється → Відправлено →
   Доставлено» (сповіщення про кожну зміну). Скасувати можна, поки замовлення «Нове» — підказка показує,
   скільки ще лишилось.
6. **Особисті дані** → змінити телефон/адресу → «Зберегти».
7. **Оновлення токена:** DevTools → Application → Local Storage → змінити значення `shop.accessToken` →
   відкрити «Мої замовлення»: у Network видно `401` → `POST /api/auth/refresh` → повтор запиту `200`.
8. **Безпека:** зміна пароля; «Видалити обліковий запис» (ввести `ВИДАЛИТИ`) → сторінка входу.
   Після цього — команда з п. 6 ЛР №2: замовлення покупця позначені `isDeleted: true`.

---

## Уся система одразу

```powershell
.\scripts\start-all.cmd                   # RabbitMQ → User → Business → Gateway
npx newman run postman/MWP-Labs.postman_collection.json
.\scripts\start-web.cmd                   # Web UI, окремий термінал (не закривати)
.\scripts\stop-all.cmd                    # зупинка; -Volumes — разом із даними
```
