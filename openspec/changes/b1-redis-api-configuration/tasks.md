# Tasks

## 1. Согласование спецификации

- [x] 1.1 Передать `proposal.md`, `specs/auth-api/spec.md` и `design.md` на человеческое ревью как этап спецификации по ADR-002. На ревью пройти чек-лист ниже; для каждого пункта зафиксировать согласованное решение либо явную отсрочку с ответственным:
  - [x] Выбор Redis-клиента: `ioredis`.
  - [x] Общий deadline startup readiness — 10 секунд на подключение и проверку; при истечении процесс завершится с ненулевым кодом без HTTP listener. Выбрано пользователем в ответе на ревью.
  - [x] Readiness через `PING`; повторы и задержка остаются внутри общего 10-секундного бюджета; при неудаче клиент закрывается. Закрытие проверяется отдельным unit-тестом через fake client.
  - [x] `REDIS_URL`: поддерживаются `redis://` и `rediss://`; обязателен host, port при наличии — `1..65535`, допускаются credentials и один числовой database path; query и fragment запрещены. Некорректный URL отклоняется до подключения без вывода пароля или полного URL.
  - [x] Локальный Redis в Compose: порт только на `127.0.0.1`, healthcheck `redis-cli ping`, AOF persistence с именованным volume и `noeviction`, с учётом будущих BullMQ-очередей.
  - [x] `TRUSTED_ORIGINS`: разбор списка и строгая валидация согласованы; локальный пример для `.env.example` — `http://localhost:3000`.
  - [x] Preflight: проверить контракт для четырёх OpenAPI-путей и зарегистрированного `GET /health`; источники `Access-Control-Allow-Methods` — метаданные зарегистрированного Nest-маршрута либо OpenAPI для маршрута без обработчика. Проверить `204` без тела и cookie, `Content-Type` и точные тела `403`/`404`; в B1 CORS/preflight используют только `Origin`, без fallback на `Referer`.
  - [x] После рассмотрения вопросов записать reviewer, ссылку, просмотренную ревизию, решения и оставшиеся вопросы в журнале согласований. Нерешённые вопросы, влияющие на поведение или матрицу тестов, блокируют согласование тестов; остальные должны быть явно отложены с ответственным. При замечаниях обновить артефакты и повторно передать спецификацию.
- [ ] 1.3 Передать на повторное человеческое ревью уточнения к уже одобренной спецификации: deadline Redis readiness отсчитывается от первой попытки подключения; валидатор возвращает очищенный список origin; `TRUSTED_ORIGINS` ограничен `http`/`https`; CORS/preflight добавляют `Vary: Origin`. Проверка: reviewer и просмотренная ревизия зафиксированы в журнале; до согласования этих уточнений тестовое ревью и реализация не начинаются.

## 2. Подготовка и согласование тестов до реализации

- [x] 2.1 Подготовить тесты `apps/api/src/config/env.validation.spec.ts` для default `REDIS_URL`, `redis://`/`rediss://`, host, допустимого port, credentials, database path, отказа неподдерживаемой схемы, пустого host/port/path, невалидных значений и запрета query/fragment. Проверить trimming пробелов и пустые элементы с возвратом очищенного списка, отсутствующий/пустой/пробельный список, смешанный корректный/некорректный список и строгий формат origin: только `http`/`https`, `https://app.example.com/`, пустой port и записи с path/query/fragment/userinfo/wildcard отклоняются, а `https://APP.example.com:443` принимается. Ошибки не раскрывают пароль или полный URL.
- [x] 2.2 Подготовить unit-тест readiness gate с fake client: успешный `PING` сохраняет соединение, временный сбой повторяется, зависший `PING` завершается по deadline и вызывает `close`. Процессными тестами проверить успешный ответ Redis до `listen`, неотвечающий endpoint и отказ подключения (ненулевой выход не позднее 10 секунд от первой попытки подключения, listener не открыт, пароль/полный URL не выведен), а также отклонение некорректного URL до сетевого подключения.
- [x] 2.3 Подготовить HTTP-тесты CORS/preflight через Nest HTTP adapter и Supertest: доверенный `Origin` на успехе и ошибке, credentials/exposed headers/`Vary: Origin`; `204` без тела и без cookie для каждого документированного auth-пути (`POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /users/current`); методы `POST` для auth-путей и `GET` для `/users/current`; `Access-Control-Allow-Headers: Content-Type`. Добавить зарегистрированный, но не входящий в auth OpenAPI `GET /health`: `OPTIONS /health` с доверенным `Origin` возвращает `204`, `Access-Control-Allow-Methods` содержит `GET`, полученный из метаданных Nest-маршрута. Для известного пути проверить `403` с точным телом `{"code":"CSRF_REJECTED","message":"Источник запроса недопустим"}` для недоверенного/`null`/без `Origin`; отдельно проверить, что без `Origin` тот же `403` возвращается и при доверенном `Referer`. Для неизвестного пути с доверенным, недоверенным и отсутствующим `Origin` — `404` с точным телом `{"code":"ROUTE_NOT_FOUND","message":"Маршрут не найден"}`; для доверенного `Origin` проверить CORS-заголовки и `Vary: Origin`. Положительное сопоставление `Referer` и его тесты относятся к B2/CSRF, не к B1. Проверка: матрица включает соответствующие сценарии `auth-api`, не добавляет auth endpoint’ы и не зависит от cookie.

Матрица сценариев подготовленных тестов:

| Сценарий | Тест |
| --- | --- |
| Конфигурация Redis и `TRUSTED_ORIGINS`, включая очищенный список, только `http`/`https` и смешанный некорректный список | `apps/api/src/config/env.validation.spec.ts` |
| Поддерживаемые REDIS_URL и отказ некорректной конфигурации без утечки | `apps/api/src/config/env.validation.spec.ts` |
| Успешный PING оставляет клиент открытым; временная ошибка повторяется; зависший PING закрывает клиент по deadline | `apps/api/src/redis-readiness.spec.ts` → `confirms readiness with PING and leaves the client open on success`; `retries a transient PING error and keeps the client when Redis becomes ready`; `closes the client when PING does not resolve within the readiness budget` |
| Redis подтверждён до открытия HTTP listener | `apps/api/test/redis-startup.e2e-spec.ts` → `does not listen for HTTP until Redis readiness is confirmed` |
| Redis принимает соединение, но не отвечает: deadline от первой попытки подключения, порт и секреты | `apps/api/test/redis-startup.e2e-spec.ts` → `exits within the Redis deadline without listening or logging credentials when Redis accepts but never responds` |
| Redis отклоняет подключения: deadline от первой попытки, порт и закрытие соединений | `apps/api/test/redis-startup.e2e-spec.ts` → `exits within the readiness deadline when Redis refuses connections` |
| Некорректный REDIS_URL отклоняется до соединения без утечки | `apps/api/test/redis-startup.e2e-spec.ts` → `rejects an invalid Redis URL before connecting or opening the HTTP port` |
| Успешный запуск закрывает Redis-соединение при штатной остановке | `apps/api/test/redis-startup.e2e-spec.ts` → `does not listen for HTTP until Redis readiness is confirmed` (cleanup asserts no active Redis connections) |
| Документированные preflight-пути и зарегистрированный `GET /health` | `apps/api/test/cors-preflight.e2e-spec.ts` → `answers OPTIONS $path...`; `derives GET for the registered /health route outside auth OpenAPI` |
| Успешный обычный ответ с доверенным Origin содержит CORS-заголовки | `apps/api/test/cors-preflight.e2e-spec.ts` → `adds credentialed CORS headers to a successful response from a trusted Origin` |
| Выбранные по Origin ответы содержат `Vary: Origin` | `apps/api/test/cors-preflight.e2e-spec.ts` → проверки `Vary` в trusted success/error и preflight-сценариях |
| Origin-only preflight, включая доверенный Referer без Origin | `apps/api/test/cors-preflight.e2e-spec.ts` → `rejects a known-path preflight with %s using the CSRF contract` |
| Неизвестный OPTIONS и CORS-заголовки доверенного Origin на ошибке | `apps/api/test/cors-preflight.e2e-spec.ts` → `returns the ROUTE_NOT_FOUND contract...`; `adds credentialed CORS headers to an error response from a trusted Origin` |
| Нормализация регистра и стандартного порта в HTTP и HTTPS Origin | `apps/api/test/cors-preflight.e2e-spec.ts` → `matches Origin case and default-port normalization for %s` |
- [ ] 2.4 После согласования уточнений спецификации по задаче 1.3 передать готовые тесты вместе с перечнем «сценарий → тест» на отдельное человеческое ревью. Не начинать реализацию до согласования тестов. Проверка: журнал ниже фиксирует reviewer, ссылку на согласование и ревизию тестов; все замечания обработаны.

## 3. Реализация после согласования тестов

- [ ] 3.1 После согласования тестов добавить выбранный `ioredis` и инфраструктурный адаптер с узкой границей `PING`/`close`. Подключить readiness-проверку до HTTP listen и закрывать соединения при остановке приложения; не реализовывать Pub/Sub или снимки в B1. Проверка: согласованные startup-тесты проходят; при отказе API не слушает порт и выдаёт безопасную диагностику.
- [ ] 3.2 Расширить валидацию окружения для `REDIS_URL` и обязательного списка `TRUSTED_ORIGINS`; настроить credentials-CORS и `Retry-After` exposure. Реализовать preflight в соответствии с `auth-api`, различая известные и неизвестные маршруты. Проверка: согласованные тесты конфигурации и HTTP CORS/preflight проходят, включая `204`/`403`/`404`.
- [ ] 3.3 Добавить локальный Redis в `compose.yaml`: loopback-публикация `127.0.0.1`, healthcheck `redis-cli ping`, AOF persistence с именованным volume и `noeviction`. Обновить `apps/api/.env.example` с `TRUSTED_ORIGINS=http://localhost:3000`, корневой README и README API. Проверка: `docker compose config` проходит; согласованные команды запуска показывают PostgreSQL и Redis готовыми; инструкции README соответствуют выбранной конфигурации.
- [ ] 3.4 Обновить существующие e2e/integration setup так, чтобы startup gate использовал реальный Redis только там, где запускается полное Nest-приложение, а unit-тесты подменяли Redis-клиент. Проверка: API e2e и integration наборы запускаются при доступных PostgreSQL и Redis и не создают обработчики авторизации, сессии или лимиты.

## 4. Интеграционная проверка

- [ ] 4.1 Выполнить целевые проверки API: `pnpm --filter @warehouse/api test`, `pnpm --filter @warehouse/api typecheck`, `pnpm --filter @warehouse/api build`, `pnpm --filter @warehouse/api lint`; выполнить тесты e2e/integration по README с локальными PostgreSQL и Redis. Проверка: все целевые команды завершаются успешно.
- [ ] 4.2 Проверить форматирование и OpenSpec: `pnpm format:check` и `pnpm exec openspec validate b1-redis-api-configuration --strict --no-interactive`. Проверка: обе команды проходят, diff содержит только файлы B1 и документацию, требуемую этим change.

## Журнал согласований

- **Спецификация:** базовая версия одобрена пользователем после ревью `be087ab`; последующие уточнения Origin-only, `ioredis`, `PING`, deadline 10 секунд, формат `REDIS_URL` и локальная Compose-политика подтверждены в текущем обсуждении. В текущем diff добавлены уточнения о начале deadline, очищенном массиве `TRUSTED_ORIGINS`, разрешённых схемах `http`/`https` и `Vary: Origin`; они ожидают повторного человеческого ревью. Reviewer прежних уточнений: пользователь; внешняя ссылка: не предоставлена; просмотренная исходная ревизия: `be087ab`.
- **Тесты:** обновлены по результатам AI-ревью и ожидают отдельного человеческого ревью после согласования уточнений спецификации. Проверяются retries, зависший `PING`, очищенный allowlist, CORS на успехе/ошибке, `Vary: Origin` и deadline от первой Redis-попытки. Имена файлов описывают поведение без префикса `b1-`. Reviewer: —; ссылка: —; просмотренная ревизия: текущий незакоммиченный diff.
- **Реализация:** не начиналась; зависит от согласования тестов.
- **Web → API, пункт 1.2:** Web предварительно предпочитает прямой HTTP-вызов при условии Web/API на одном HTTPS-site; Юра согласен с этой оценкой, если Next не проверяет сессию на сервере. Позиция дана в отзыве команды на ревизию `cb22b12`; ссылка на конкретный review thread в контексте не предоставлена. Финальное решение не принято: production-домены и схема балансировщика неизвестны. Ответственный за решение — тимлид/команда.
- **IP и критерий #83:** production-балансировщик, доверенная proxy-граница и источник IP остаются открытыми; ответственный — тимлид/команда. После решения подготовить тест определения IP по согласованной схеме; перенос теста требует явного согласования и обновления issue #83.
- **Redis readiness:** согласованы `ioredis`, `PING`, повторы внутри общего deadline 10 секунд и закрытие клиента при неудаче; unit-проверка закрытия использует fake client через readiness boundary.
- **Preflight:** спецификация одобрена с Origin-only границей B1. Известный `OPTIONS` без `Origin` даёт `403 CSRF_REJECTED`, даже если передан доверенный `Referer`; положительная проверка `Referer` и её тесты остаются в B2/CSRF.

## Workflow follow-up

- До любой части B1, зависящей от IP, отдельно согласовать доверие к прокси и правило определения адреса клиента; не включать `trust proxy`/`X-Forwarded-For` до фиксации решения.
- Не подключать B9 до записи решения о доверенных прокси и источнике IP и человеческого согласования теста по критерию #83. Если тест переносят, получить явное одобрение переноса и обновить issue с ответственным.
- Независимые Redis/CORS изменения не блокируются открытым решением о production-доменах и IP.
- Выбор транспорта Web → API (прямой вызов, прокси Next или другая схема) остаётся команде в связке с F1/F5; этот выбор не является разрешением на реализацию конкретного транспорта в B1.
