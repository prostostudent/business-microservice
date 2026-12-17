# Онлайн-магазин на мікросервісах — лабораторні роботи з курсу «Сучасні WEB-технології»

**Варіант 4. Замовлення товарів в онлайн магазині.**
Мікросервіси: **Покупець** (User microservice) та **Замовлення товару** (Business microservice).

Стек: Node.js + Express.js, MongoDB (окрема БД для кожного сервісу), RabbitMQ, Docker + Docker Compose, Angular, Postman.

## Архітектура

```
                         ┌──────────────── мережа Docker shop-network ────────────────┐
 Web UI (Angular)        │                                                            │
 http://localhost:4200 ──┼─▶ API Gateway ──┬─▶ User microservice (Покупець) ──▶ user-db   (MongoDB)
 Postman                 │   :8080/api     │      :8081        ▲                       │
                         │                 │                   │ події                 │
                         │                 │            RabbitMQ shop.events :5672     │
                         │                 │                   ▼                       │
                         │                 └─▶ Business microservice (Замовлення) ─▶ order-db (MongoDB)
                         │                        :8082                               │
                         └────────────────────────────────────────────────────────────┘
```

- User microservice видає JWT; усі запити до бізнес-методів містять токен, прострочений токен оновлюється.
- Мікросервіси обмінюються подіями через RabbitMQ (`customer.*`, `order.*`) з transactional outbox
  та ідемпотентними споживачами.
- Видалення покупця: у User microservice дані видаляються повністю, у Business microservice замовлення
  покупця позначаються як видалені (soft delete).

## Структура репозиторію

| Тека | Лабораторна | Опис |
|---|---|---|
| `user-microservice/` | ЛР №1 | Покупець: реєстрація, вхід (JWT), особисті дані |
| `order-microservice/` | ЛР №2 | Замовлення товару: пошук товарів, замовлення, soft delete |
| `messaging-queue-service/` | ЛР №2 | RabbitMQ для обміну повідомленнями між сервісами |
| `api-gateway/` | ЛР №3 | Єдина точка входу `/api`, проксування та агрегація |
| `web-ui/` | ЛР №4 | Angular-застосунок: каталог, кошик, замовлення, особистий кабінет |
| `postman/` | — | Колекція Postman `MWP-Labs` з тестами всіх методів API |
| `docs/` | — | Звіти до лабораторних робіт |
| `scripts/` | — | Запуск/зупинка всіх сервісів у Docker, запуск Web UI (`start-web.cmd`) |

Деталі — у `docs/LR1.md` … `docs/LR4.md` та README кожного сервісу.

## Швидкий старт

Потрібні Docker Desktop (з Docker Compose) і Node.js ≥ 24.

```powershell
.\scripts\start-all.cmd     # створює .env, мережу shop-network і запускає RabbitMQ, сервіси та шлюз
.\scripts\start-web.cmd     # Web UI: http://localhost:4200 (перший запуск сам виконає npm install)
```

`start-web.cmd` запускає Angular dev-сервер у поточному вікні консолі: не закривайте його, поки працюєте з UI
(зупинка — `Ctrl+C`). Те саме вручну: `cd web-ui`, `npm.cmd install`, `npm.cmd start`.

| Адреса | Що це |
|---|---|
| http://localhost:4200 | Web UI |
| http://localhost:8080/api | API Gateway (`/api/health` — стан сервісів) |
| http://localhost:8081 | User microservice |
| http://localhost:8082 | Business microservice |
| http://localhost:15672 | RabbitMQ Management (логін і пароль — у `messaging-queue-service/.env`) |

Зупинка: `.\scripts\stop-all.cmd` (з `-Volumes` — разом із даними). Для Linux/macOS є відповідні `.sh`-скрипти.

Обгортки `.cmd` запускають `start-all.ps1` / `stop-all.ps1` з `-ExecutionPolicy Bypass` лише для одного процесу
PowerShell, тож працюють і тоді, коли у Windows PowerShell вимкнено виконання скриптів
(«running scripts is disabled on this system»); системні налаштування не змінюються.
Якщо скрипти дозволено (або у PowerShell 7), `.ps1` можна запускати напряму.
З тієї ж причини для Node.js використовується `npm.cmd`: команда `npm` у Windows PowerShell запускає `npm.ps1`
і теж блокується (альтернатива — `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` у поточному вікні).
Термінал, відкритий до встановлення Docker Desktop, не знає команди `docker` — відкрийте новий
(скрипти запуску знаходять `docker.exe` самі).

Тестування API: імпортуйте `postman/MWP-Labs.postman_collection.json` у Postman (див. `postman/README.md`).

Сценарій демонстрації кожної лабораторної — `docs/DEMO.md`.
