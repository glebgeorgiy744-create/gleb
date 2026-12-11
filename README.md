# Gleb — локальное приложение

## Запуск на Windows

Откройте Docker Desktop и PowerShell в `C:\Projects\Gleb\app`. Проект `gleb-storage` запускает приложение с PostgreSQL и использует существующий том `gleb-storage_postgres-data`. Для новой базы сначала выполните [одноразовую настройку и миграции](docs/POSTGRESQL-STORAGE.md#first-time-initialization).

```powershell
docker compose up -d --wait
docker compose ps
curl.exe -fsS http://127.0.0.1:41738/api/v1/ready
```

Откройте http://127.0.0.1:41738/ после ответа HTTP 200 с `storage: available` от проекта `gleb-storage`. Если порт занят другой средой Gleb, оставьте её в прежнем состоянии и дождитесь освобождения порта. Ответ готовности чужой среды не подтверждает запуск проекта разработки.

- Остановить с сохранением данных — `docker compose stop`.
- Перезапустить — `docker compose restart`, затем повторить проверку готовности.
- Проверить состояние и журналы — `docker compose ps` и `docker compose logs`.

Миграции и создание учётных данных выполняются отдельно. Используйте отдельный профиль браузера и синтетические данные. `start.cmd` запускает диагностический HTTP-режим без редактирования.

## Разработка

Для браузерных тестов установите Chromium отдельной командой:

```powershell
npm.cmd exec --offline -- playwright install chromium
npm.cmd test
```

Команда с расширением `.cmd` работает без изменения политики исполнения PowerShell. Первый запуск установки Chromium скачивает браузер в стандартный кэш Playwright. Браузерные наборы используют общие тестовые порты и запускаются последовательно.

| Команда | Назначение |
|---|---|
| `npm.cmd run typecheck` | Проверяет сервер и TypeScript-инфраструктуру в режиме strict. Frontend написан на JavaScript. |
| `npm.cmd run test:unit` | Запускает модульные тесты через встроенный `node:test`. |
| `npm.cmd run test:integration` | Проверяет реальные HTTP-серверы на динамических портах. |
| `npm.cmd run test:e2e` | Запускает регрессии Modular через сервер приложения. |
| `npm.cmd run test:legacy` | Запускает те же регрессии на исходном HTML v0.3. |
| `npm.cmd test` | Проверяет типы, прикладные модули, HTTP-интеграцию, регрессии Modular и контроль браузерных ошибок. |
| `npm.cmd run test:known-defects` | Запускает DEF-001–005 на Modular и Legacy. Открытые дефекты дают код 1. |
| `npm.cmd run test:visual` | Сравнивает пары снимков Legacy и Modular на одинаковых фикстурах. |
| `npm.cmd run test:browser-errors` | Проверяет обнаружение исключения страницы и ошибки консоли в отдельном контексте. |
| `npm.cmd run test:all` | Проверяет типы, запускает модульные, HTTP и все браузерные наборы. Известные падения видны и дают ненулевой код после завершения браузерного прогона. |

Для одного проекта можно передать `-- --project=modular` или `-- --project=legacy` в команду `test:known-defects`.

## Изоляция

Тестовая фикстура запускает Legacy на `127.0.0.1:41739/legacy` и обычный сервер Gleb без хранилища для Modular на `127.0.0.1:41740/`. Оба останавливаются при завершении worker. Playwright запускает собственный Chromium и отдельный контекст на тест. В сценариях двух вкладок обе страницы используют один контекст. Визуальные проверки используют отдельный контекст на каждый вариант и тот же контроль неожиданных ошибок страницы и консоли, что и E2E. Сетевые запросы за пределы двух тестовых origin блокируются.

Фикстуры синтетические. Они записываются один раз при подготовке теста, поэтому перезагрузка читает результат операций приложения. Снимки и контекст ошибок находятся в системной временной директории в папках `gleb-playwright-*`. Результаты HTTP-проверок не подтверждают поведение `file://`. Изменение viewport проверяет раскладку, а проверка на физическом смартфоне остаётся отдельной задачей.

Визуальные проверки фиксируют время и часовой пояс, дожидаются шрифтов и снимают кадры с отключёнными анимациями. Размеры кадров должны совпадать. Допуск на шум растеризации Chromium ограничен примерно 0,01% пикселей и двумя единицами на цветовой канал.

## Backend и API

`src/server/main.ts` управляет запуском, `server.ts` создаёт сервер, проверяет границу HTTP и управляет остановкой. `assets.ts` задаёт разрешённые маршруты frontend. `requests.ts` проверяет заголовки, читает JSON и ограничивает ожидание операции. `src/api/` содержит маршруты, валидаторы и асинхронный контракт `ContactService`. Синтетическая реализация находится только в тестовой фикстуре.

| Маршрут | Операция |
|---|---|
| `GET /api/v1/health` | Доступность HTTP-процесса |
| `GET /api/v1/ready` | Готовность совместимого PostgreSQL. При отключённом или недоступном хранилище отвечает 503 |
| `GET /api/v1/session` | Токен экземпляра в ответе с `Cache-Control: no-store`. Браузер держит его в памяти и передаёт в `X-Gleb-Token` |
| `GET /api/v1/contacts/:id` | Контакт и упорядоченная история |
| `GET /api/v1/contacts/:id/messages` | Упорядоченная история контакта |
| `PATCH /api/v1/contacts/:id` | PostgreSQL требует `{ operationId, name, expectedRevision }`. Идентичный повтор возвращает исходный снимок. Устаревшая ревизия новой операции даёт `409 revision_conflict` |
| `POST /api/v1/contacts/:id/messages` | Принимает `{ operationId, text }`. Создание даёт `201`, точный повтор возвращает то же сообщение с `200`, повтор ID с другим контактом или текстом — `409 operation_conflict` |

Маршруты чтения также поддерживают HEAD. Базовый запуск без PostgreSQL оставляет редактирование отключённым. Маршруты списка, создания контактов, страниц переписки, настроек и черновиков описаны в [FRONTEND-006.md](docs/FRONTEND-006.md). Тела ошибок имеют вид `{ error: { code, message } }`. Неизвестный маршрут даёт 404, неподдерживаемый метод — 405, ограничения тела и заголовков — 413 и 431, неподдерживаемое содержимое — 415, тайм-ауты запроса и операции — 408 и 504.

The browser records each recovery intention in IndexedDB before dispatch and validates the server acknowledgment before publishing confirmed state. See the [coordination design](docs/006-COORDINATION-DESIGN.md) for retry, draft ownership and preference outcomes.

Авторитетный контракт PostgreSQL, коды исходов, запуск и обязательная проверка приведены в [POSTGRESQL-STORAGE.md](docs/POSTGRESQL-STORAGE.md). После `503 commit_unknown` или потери ответа повторяют исходные метод, цель, идентификатор операции и данные. Тестовый сервис поддерживает прежний PATCH без `operationId` для существующих регрессионных проверок.

### Границы и лимиты

- Сервер слушает только `127.0.0.1`. Принимаются единственный точный `Host` с портом, точный `Origin` при его наличии и обязательный `Origin` на изменяющем запросе. Изменяющие маршруты требуют случайный токен экземпляра в `X-Gleb-Token`. Разрешающего CORS нет.
- Раздача frontend сопоставляет сырые URL с таблицей ресурсов. Legacy, скрытые файлы, конфигурации, серверный код и тесты не раздаются. API-ответы используют `no-store`, защитные заголовки и политику ресурсов того же origin. Ошибки не возвращают стек, системные пути или содержимое запроса.
- Лимиты: заголовки 8 КиБ, JSON 32 КиБ, заголовки до 5 секунд, тело до 10 секунд, общий парсер HTTP до 15 секунд, прикладная операция до 5 секунд. JSON должен быть UTF-8 с типом `application/json`. Неизвестные поля отклоняются. ID операций содержат 1–64 символа ASCII из букв, цифр, `_` и `-`. Идентификаторы контактов PostgreSQL — UUID. Имя ограничено 120, сообщение 4000 единицами UTF-16. Ревизия — неотрицательное безопасное целое.
- Эта модель ограничивает доступ браузера с постороннего origin. Локальные процессы по-прежнему могут обращаться к loopback. Удалённое размещение потребует аутентификации, авторизации и TLS.

## Контрольная база v0.3

Оба frontend используют общий регрессионный набор. Известные дефекты вынесены в отдельные проверки ожидаемого поведения.

Контроль GLEB-04-003: 18 регрессий прошли на каждом frontend, восемь модульных и восемь визуальных проверок прошли. DEF-001–005 воспроизведены на обеих целях.

| Проверка | Наблюдение |
|---|---|
| DEF-001 | После последовательной отправки со второй вкладки первое из двух новых сообщений исчезло. |
| DEF-002 | После смены раздела в устаревшей вкладке последнее сообщение заменилось последней записью исходной фикстуры. |
| DEF-003 | При возврате в чат поле черновика пустое. |
| DEF-004 | При возврате в оба чата оба поля черновиков пустые. |
| DEF-005 | После перезагрузки поле черновика пустое. Сохранение после перезагрузки входит в требования v0.4. |

Пользовательские базы, фотографии, импорты и резервные копии следует хранить физически вне рабочей копии. Правила `.gitignore` помогают исключить случайное добавление файлов в Git.
## Historical Compose smoke checks (005C)

Use WSL 3.0.5 in WSL 2 mode and Docker Desktop 4.102.0 on Windows.
Run the following from the repository root with Node 26.15.0:

```powershell
node infra/init-local-secrets.mjs
docker compose -p gleb-005c-smoke -f compose.yaml config --quiet
docker compose -p gleb-005c-smoke -f compose.yaml pull db
docker compose -p gleb-005c-smoke -f compose.yaml up --build --wait
curl.exe --fail http://127.0.0.1:41738/
docker compose -p gleb-005c-smoke -f compose.yaml ps
```

Verify the app binding in `docker compose -p gleb-005c-smoke -f compose.yaml ps` is `127.0.0.1:41738` and
the database has no host port mapping. Confirm the three roles and their privileges:

```powershell
docker compose -p gleb-005c-smoke -f compose.yaml exec -T db psql -U postgres -d gleb -c "SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls FROM pg_roles WHERE rolname IN ('postgres','gleb_migrator','gleb_app') ORDER BY rolname"
docker compose -p gleb-005c-smoke -f compose.yaml exec -T db psql -U postgres -d gleb -c "SELECT has_schema_privilege('gleb_migrator','gleb','CREATE') AS migrator_create, has_schema_privilege('gleb_app','gleb','USAGE') AS app_usage, has_schema_privilege('gleb_app','gleb','CREATE') AS app_create"
```

Expect all four role flags to be false for both non-admin roles. Expect the
schema check to return true, true, false. Repeat after stopping and resuming
the stack to check that the initialized volume is reused.

The base Compose application serves HTTP for smoke checks with editing disabled. PostgreSQL runs on its own
internal network and initializes the administrator, migration and application
roles on first boot. Keep the ignored `.gleb-local` credentials with their
volume. Regenerating a file does not rotate a password in an initialized database.
Use synthetic data and a fresh browser profile for these checks.

Use `docker compose -p gleb-005c-smoke -f compose.yaml stop` for graceful shutdown and `docker compose -p gleb-005c-smoke -f compose.yaml up --wait`
to resume. On failure, inspect `docker compose -p gleb-005c-smoke -f compose.yaml ps -a` and local service logs.
PostgreSQL initialization scripts run only on an empty data directory. For a
failed initial bootstrap, stop that Compose project and retry with a fresh
synthetic project name using `docker compose -p gleb-005c-retry -f compose.yaml up --build --wait`.
Stop the first project before retrying to release port 41738. Retain the original
volume for diagnosis. Keep Flyway selection and application migrations gated
as recorded in TASK.md.
