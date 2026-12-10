# Tasks

## 1. Согласование внешнего поведения

- [ ] 1.1 Передать представителям Web proposal и `warehouse-management` на
  ревью: подтвердить единственное поле `name`, маршруты, статусы, порядок
  списка `createdAt DESC, uuid DESC`, обёртки `warehouse`/`warehouses`, единый
  `404`, `Cache-Control: no-store`, регистронезависимый UUID пути и отсутствие
  пагинации, credentialed CORS/preflight и порядок ошибки `UUID → body`;
  проверка: в задаче или PR есть комментарий с согласием и примерами
  запросов/ответов.
- [x] 1.2 Сверить `400`/`401`/`403`/`503`, error envelope и порядок
  `маршрут/метод → Origin/Referer → сессия → UUID → body → owner scope` с
  согласованной ревизией PR #61; для `GET` этап источника пропускается,
  отсутствующие одновременно `Origin` и `Referer` на изменяющем маршруте дают
  `403`, а credentialed CORS/preflight применяется также к складам. Текущая
  сверка опирается на финальный merge-коммит #61 `53af9379`, включённый в
  ветку, и не заменяет approval warehouse-спеки и тестов. При
  изменении наблюдаемого поведения обновить proposal, spec и design; проверка:
  `pnpm exec openspec validate add-warehouse-crud --strict --no-interactive`
  проходит, а согласованная ревизия указана в журнале ниже.
- [ ] 1.3 Получить человеческое согласование спецификации по ADR-002 и
  зафиксировать человека, ссылку и ревизию; проверка: журнал согласований
  содержит эти три значения, а change ещё не получает implementation-код.
- [x] 1.4 После слияния #61 перенести общий справочник ошибок из auth-дизайна в
  `docs/api/error-codes.md`, обновить ссылку auth-спеки и добавить
  `404 WAREHOUSE_NOT_FOUND` с сообщением «Склад не найден»; проверка: auth- и
  warehouse-спеки ссылаются на один справочник, а в #61 не добавлялся код
  склада.

## 2. Зависимость авторизации и ревью тестов

- [ ] 2.1 Дождаться необходимой части #40: поддерживаемого способа определить
  текущего пользователя и подготовить сессии двух тестовых пользователей,
  получить `401` без сессии и воспроизвести недоступность проверки сессии.
  Вся авторизация не является предварительным условием; обход доступа не
  добавляется. Проверка: соответствующий auth e2e-сценарий проходит и его
  ревизия записана в design или журнале change.
- [ ] 2.2 До добавления warehouse-тестов отдельно выполнить существующие
  зелёные наборы: `pnpm --filter @warehouse/api test --runInBand` и
  `pnpm --filter @warehouse/api test:integration test/prisma.integration-spec.ts`.
  После изоляции из 2.3, но до добавления `warehouses.e2e-spec.ts`, отдельно
  выполнить `pnpm --filter @warehouse/api test:e2e test/app.e2e-spec.ts`.
  Проверка: каждая команда проходит только на существующих соответствующих
  тестах, а её результат и число тестов записаны в PR.

  После добавления warehouse-тестов существующий зелёный unit-набор запускать
  отдельно по явным путям (из корня репозитория):

  ```sh
  pnpm --filter @warehouse/api test --runInBand --runTestsByPath src/app.controller.spec.ts src/config/env.validation.spec.ts src/prisma/database-url.spec.ts src/prisma/test-database-setup.spec.ts src/prisma/prisma.service.spec.ts
  ```

  Integration и e2e запускать последовательно: каждый setup пересоздаёт схему
  одноразовой БД. Общая команда unit `test --runInBand` после добавления новых
  тестов намеренно красная до реализации; это не baseline.
- [x] 2.3 Использовать изоляцию e2e из отдельного PR #76, коммит `469bfc6`,
  включённый в текущую ветку. Общие `globalSetup`/`setupFiles`, защита
  `public.User`/`public.Warehouse`, валидация URL и проверки фактической БД
  уже реализованы; повторная реализация не требуется. Проверка для будущих
  изменений: `pnpm --filter @warehouse/api test:e2e test/app.e2e-spec.ts`
  проходит на полностью одноразовой БД из `TEST_DATABASE_URL` с ограниченной
  ролью. Инфраструктура сверена с кодом #76; результаты текущей сверки ниже.
- [ ] 2.4 Написать red-тесты по сценариям `warehouse-management`, включая
  запрет `ownerUuid`, нормализацию внешних whitespace code points, границы 100
  Unicode code points, повторяющиеся имена, пустой список, CRUD, изоляцию A/B,
  `400` с `REQUIRED`, `NAME_TOO_LONG` и `INVALID_REQUEST` для `U+0000`, `401`,
  `403`, `404`, `503`, повторное удаление и приоритет отказов: `403` раньше
  сессии и данных, `401`/`503` раньше UUID, UUID раньше тела и owner scope,
  стабильную сортировку, канонизацию UUID, `Cache-Control: no-store`,
  credentialed CORS/preflight, `onDelete: Restrict` и гонку удаления. Отдельные
  команды для новых наборов:

  - `pnpm --filter @warehouse/api test:integration test/warehouses.integration-spec.ts`;
  - `pnpm --filter @warehouse/api test:e2e test/warehouses.e2e-spec.ts`;
  - `pnpm --filter @warehouse/api test -- warehouses --runInBand`.

  До реализации integration red-тест через raw SQL ожидает таблицу `Warehouse`
  в test schema и падает assertion-ом, потому что таблицы ещё нет. Он не
  использует `prisma.warehouse`, так как до 3.1 в сгенерированном клиенте нет
  этого delegate и результатом был бы не относящийся к поведению `TypeError`.
  После 2.3 e2e red-тест получает текущий `404` вместо ожидаемого
  CRUD-ответа. Unit red-тест запускается после появления минимальной тестируемой
  формы модуля и должен падать assertion-ом наблюдаемого правила валидации или
  owner scope, а не ошибкой импорта.

  Матрица согласуемых тестов:

  - unit: ECMAScript trim, сохранение внутренней табуляции, 100/101 Unicode
    code points, `REQUIRED`, `NAME_TOO_LONG`, не-объектное тело, нестроковый
    `name`, `U+0000`, лишние поля, невалидный UUID, его канонизация к нижнему
    регистру и mapping нулевой owner-scoped мутации/P2025 в
    `WAREHOUSE_NOT_FOUND`;
  - integration: raw SQL red-проверка отсутствующей таблицы до 3.1; затем UUID
    и серверные timestamps без предположения об их равенстве, нормализованное
    имя в БД, два склада одного владельца с одинаковым именем, сохранность
    после перезапуска, выборка только по `ownerUuid`, `onDelete: Restrict` и
    список с явно заданными разными и равными `createdAt` для проверки
    `createdAt DESC, uuid DESC`; прямые SQL INSERT принимают 100 эмодзи и
    отклоняют пустое имя и 101 эмодзи CHECK-ограничением; метаданные подтверждают
    составной B-tree индекс `ownerUuid, createdAt DESC, uuid DESC` без условия
    и уникальности, отдельно от сортировки запроса;
  - e2e успешных ответов: `POST`, `GET /:uuid` и `PATCH` в обёртке
    `warehouse`, пустой и отсортированный список в `warehouses`, `DELETE 204`
    без тела, UUID пути в верхнем регистре, `Cache-Control: no-store` и
    обновлённый `updatedAt` после `PATCH` без сравнения `createdAt` и
    `updatedAt` при создании, а также `Access-Control-Allow-Origin` и
    `Access-Control-Allow-Credentials` и
    `Access-Control-Expose-Headers: Retry-After` для доверенного источника;
  - e2e ошибок данных: точные JSON-тела `REQUIRED`, `NAME_TOO_LONG`,
    `INVALID_REQUEST` для `U+0000`, а после добавления кода в общий справочник —
    `WAREHOUSE_NOT_FOUND` для валидного отсутствующего, чужого и удалённого
    UUID: каждый из `GET`, допустимого `PATCH` и `DELETE` пользователя A к
    складу B возвращает ровно то же тело `404`, что и к отсутствующему UUID;
    после каждого отказа B получает склад через `GET` и видит неизменённые
    `uuid`, `name`, `createdAt`, `updatedAt`. Каждый такой ответ имеет
    `Cache-Control: no-store`; при доверенном `Origin` ошибки `400`, `401`,
    `404`, `405` и `503` также содержат точный Allow-Origin, Allow-Credentials
    и `Access-Control-Expose-Headers: Retry-After`;
  - e2e порядка отказов: неизвестный маршрут с недоверенным Origin → `404`,
    неподдерживаемый `PUT /warehouses/:uuid` без сессии и с недоверенным Origin
    → `405 METHOD_NOT_ALLOWED` с точным сообщением и `Allow`, перечисляющим
    поддерживаемые методы маршрута; `OPTIONS` не попадает в этот отказ;
    распознанный изменяющий маршрут с недоверенным Origin → `403` до сессии и
    тела, отсутствие Origin и Referer → `403`, отсутствие сессии при
    доверенном источнике → `401` до UUID/body, недоступный Redis для
    предъявленной сессии → `503` до UUID/body, действительная сессия с
    некорректным UUID или чужим UUID и некорректным телом → `400`, а
    некорректный UUID вместе с невалидным телом → `400 INVALID_REQUEST` без
    `fields`; доверенный `OPTIONS` известного маршрута → `204` с CORS и
    `no-store`, недоверенный/`null`/отсутствующий Origin → `403`, `OPTIONS`
    неизвестного маршрута → `404`;
  - e2e гонок: два параллельных `DELETE` дают одну `204` и одну `404`, а
    одновременные допустимые `PATCH` и `DELETE` дают для `DELETE` только `204`,
    а для `PATCH` — `200`, если он успел первым, либо `404 WAREHOUSE_NOT_FOUND`,
    если удаление успело первым. После обеих гонок `GET` владельца даёт `404`,
    склад отсутствует в списке. Иные статусы, в том числе `500`, недопустимы.
- [ ] 2.5 Передать тесты на человеческое ревью и зафиксировать отдельное
  согласование по ADR-002; проверка: журнал содержит ссылку, ревизию и
  подтверждает, что до approval нет реализации CRUD.

## 3. Постоянная модель и безопасное хранилище

- [ ] 3.1 Добавить модель `Warehouse`, обратную связь `User`, составной индекс
  списка `ownerUuid, createdAt DESC, uuid DESC` и Prisma migration с
  ограничением имени и явным внешним ключом `onDelete: Restrict`; проверка:
  `pnpm --filter @warehouse/api test:integration test/warehouses.integration-spec.ts`
  применяет migration к чистой test schema через global setup, который передаёт
  Prisma CLI `DATABASE_URL`, равный `TEST_DATABASE_URL`; bare
  `prisma:migrate:deploy` для этой проверки не используется.
- [ ] 3.2 Дополнить integration-тесты проверкой UUID, серверных timestamps без
  предположения `createdAt === updatedAt`, сохранности между перезапусками,
  выборки только по владельцу, одинаковых имён без ограничения уникальности,
  `onDelete: Restrict` и стабильного порядка на fixture с явно заданными
  разными и равными `createdAt`, прямых ограничений имени (100 эмодзи
  принимаются, пустое имя и 101 эмодзи отклоняются CHECK) и метаданных
  составного индекса списка; проверка:
  `pnpm --filter @warehouse/api test:integration` проходит на отдельной БД.

## 4. Защищённый HTTP CRUD

- [ ] 4.1 Создать отдельный NestJS-модуль складов с строгой Zod-валидацией и
  owner-scoped сервисом, используя только текущего пользователя из #40;
  канонизировать валидный UUID пути к нижнему регистру и преобразовывать
  нулевой результат owner-scoped мутации/P2025 в `WAREHOUSE_NOT_FOUND`, не
  разделяя поиск и изменение записи;
  проверка: unit-тесты проходят для ECMAScript trim, границы Unicode code
  points, `REQUIRED`, `NAME_TOO_LONG`, `INVALID_REQUEST`, лишних полей,
  повторяющихся имён, UUID в верхнем регистре, отсутствующего/чужого склада и
  конкурентного удаления.
- [ ] 4.2 Добавить `POST`, `GET`, `PATCH` и `DELETE` маршруты и подключить
  согласованный auth guard без передачи UUID владельца из запроса; проверка:
  e2e-тесты подтверждают обёртки `warehouse`/`warehouses`, `201`, `200`,
  `204`, `400`, `401`, единый `404`, `403` до проверки сессии и данных, `503`
  до проверки UUID и тела, `Cache-Control: no-store` для каждого ответа,
  `405` с `Allow`, credentialed CORS и preflight, включая Expose-Headers на
  ошибках, UUID раньше невалидного тела, стабильный порядок списка, точные
  статусы гонок из 2.4 и отсутствие
  изменений при отклонённом запросе.
- [ ] 4.3 Обновить `apps/api/README.md` инструкциями миграции, тестовой БД,
  auth-flow, credentialed CORS/preflight, `Cache-Control: no-store`,
  `onDelete: Restrict` и ручным CRUD-сценарием двух пользователей; проверка:
  по README можно создать склад, перезапустить API, получить его снова и
  убедиться, что пользователь B его не видит.

## 5. Интеграционная проверка и код-ревью

- [ ] 5.1 Запустить `pnpm --filter @warehouse/api test --runInBand`,
  `pnpm --filter @warehouse/api test:integration`,
  `pnpm --filter @warehouse/api test:e2e`,
  `pnpm --filter @warehouse/api lint`,
  `pnpm --filter @warehouse/api typecheck`,
  `pnpm --filter @warehouse/api build` и `pnpm format:check`; проверка: все
  команды завершаются успешно.
- [ ] 5.2 Проверить diff и передать код человеку на ревью; проверка: нет
  изменений Web/Simulation, секретов, новых неоговорённых зависимостей или
  функций вне `warehouse-management`, а результаты проверок приложены к PR.

## Журнал согласований

- Сверка с финальным auth-контрактом 10.12.2026: PR #61 слит, merge-коммит
  `53af937987138e174fc31dcac257bbd4ea0966a8` является предком HEAD.
  StasKobles согласовал spec-only этап в
  [ревью от 27.11.2026](https://github.com/warehouse-robotics-lab/warehouse-platform/pull/61#pullrequestreview-6087187005)
  на ревизии `265162e421aa6a39ed22e97ba9a4a9b123ce5d67`.
  Сверены envelope, точные `401`/`403`/`503`, порядок отказов и CORS с
  `Access-Control-Expose-Headers: Retry-After`, включая ошибки. Справочник
  перенесён в `docs/api/error-codes.md`, добавлен `WAREHOUSE_NOT_FOUND`.
  Это не является согласованием warehouse-спеки или тестов.
- Текущее замечание StasKobles:
  [ревью PR #69 от 01.12.2026](https://github.com/warehouse-robotics-lab/warehouse-platform/pull/69#pullrequestreview-6135811002),
  ревизия `6b153c8cda581719e55bdaf8a96b62221f99463f`.
  Требуется повторное совместное ревью спеки и доступных тестов; защищённые
  e2e ждут только необходимой части #40 для текущего пользователя.
- Разрешение на подготовку независимых от авторизации тестов: StasKobles,
  [ревью PR #69 от 24.11.2026](https://github.com/warehouse-robotics-lab/warehouse-platform/pull/69#pullrequestreview-6036238996),
  ревизия `311fe806a1cf7c9e5e1ca1a926218f59f9f31eae`. Ревью разрешает
  продолжать такие тесты до готовности #40; защищённые e2e требуют изоляции БД
  и необходимой части #40 для текущего пользователя. Итоговое совместное
  ревью спеки и тестов требуется перед реализацией CRUD. Это разрешение не
  закрывает 1.1, 1.2, 1.3 или 2.5.
- Согласование спецификации: пользователь подтвердил переход к тестам в этой
  сессии; итоговое согласование спеки вместе с тестами в PR ещё не получено.
- Согласование тестов: не получено.

## Результаты baseline от 25.11.2026

Проверки выполнены в `feat/api-warehouse-crud` на HEAD
`311fe806a1cf7c9e5e1ca1a926218f59f9f31eae` с локальными документальными
правками, до добавления warehouse-тестов. Node.js `24.22.2`, pnpm `11.1.1`.

| Команда | Результат |
| --- | --- |
| `pnpm --filter @warehouse/api test --runInBand` | PASS: 4 набора, 23 теста, 0 snapshots. |
| `pnpm --filter @warehouse/api test:integration test/prisma.integration-spec.ts` | Setup завершился ошибкой `TEST_DATABASE_URL is not set`; тесты не запускались. |

При первом прогоне `apps/api/.env` отсутствовал, `TEST_DATABASE_URL` не был
задан, Docker daemon был недоступен.

### Повторный baseline после настройки окружения

25.11.2026 обе команды повторно выполнены на том же HEAD с документальными
правками, после отката изменений этапа 2. Warehouse-тестов и изменений
тестовой инфраструктуры пока нет.

| Команда | Результат |
| --- | --- |
| `pnpm --filter @warehouse/api test --runInBand` | PASS: 4 набора, 23 теста, 0 snapshots. |
| `pnpm --filter @warehouse/api test:integration test/prisma.integration-spec.ts` | PASS: 1 набор, 14 тестов, 0 snapshots. |

Setup пересоздал выделенную схему `warehouse_api` тестовой БД
`warehouse_test` на `localhost:5433` и применил миграцию
`20261113000000_add_user`; прикладная БД не использовалась. Результаты
подтверждают этап 1, шаг 2 плана. На момент baseline пункт OpenSpec 2.2
оставался открытым до e2e-прогона после изоляции в 2.3. Результаты
подготовлены локально для включения в PR; публикация в GitHub не выполнялась.

## Сверка этапа 2 после включения PR #76

30.11.2026: изоляция e2e уже входит в `feat/api-warehouse-crud` через коммит
`469bfc651e6bbc6464b20d4516908a4dc0e1d443` (`test(api): isolate e2e database`,
PR #76). Общие hooks, проверки URL/public-таблиц, ограниченная роль в CI,
порядок e2e → integration и сценарий сохранности при двух адресах одной БД
сверены с кодом. Настройка одноразовой БД описана в README API; `CASCADE`
может затронуть зависимые объекты других схем этой тестовой БД.

При сверке выполнено `pnpm --filter @warehouse/api test --runInBand`: PASS,
5 наборов, 46 тестов. Это проверка текущей инфраструктуры, а не новый baseline.
E2e/integration и включаемый флагом `RUN_DB_ALIAS_TEST=1` сценарий локально
заново не запускались. Существующий e2e содержит 2 теста вместо первоначального
одного `/health`. Завершение инфраструктурной задачи 2.3 не означает
согласование warehouse-тестов или выполнение CRUD.

## Проверки правок по ревью от 01.12.2026

10.12.2026 на HEAD `6b153c8cda581719e55bdaf8a96b62221f99463f` с
незакоммиченными правками этого ревью отдельно запущены существующие и новые
тесты. Команды, SHA-256 проверенного integration-файла, целевые логи и
ограничения собраны в
[отчёте проверок](../../../docs/api/warehouse-crud-review.md).

| Набор | Результат |
| --- | --- |
| Существующие unit по пяти явным путям из 2.2 | PASS: 5 наборов, 46 тестов |
| Существующий `app.e2e-spec.ts` | PASS: 1 набор, 2 теста |
| Существующий `prisma.integration-spec.ts` | PASS: 1 набор, 14 тестов |
| Новые unit (validation + service) | Ожидаемый FAIL: 2 набора, 100 тестов; assertions поведения заглушек |
| Новый `warehouses.integration-spec.ts` | Ожидаемый FAIL: 1 набор, 14 тестов; raw SQL assertion отсутствующей таблицы |

Новые SQL-проверки принимают 100 эмодзи, отклоняют пустое имя/101 эмодзи и
проверяют метаданные индекса. SQL отдельно проверен на временной таблице с
полным откатом: отсутствие CHECK или индекса и неверные направления сортировки
обнаруживаются. Это не заменяет будущий прогон настоящей миграции.

Типы (`typecheck`), ESLint изменённого integration-файла, Prettier этого файла,
`openspec validate add-warehouse-crud --strict --no-interactive`,
`openspec validate auth-api --type spec --strict --no-interactive` и
`git diff --check` прошли. Проверки БД выполнены последовательно после запуска
локальной PostgreSQL. Полный CI, build и `RUN_DB_ALIAS_TEST=1` здесь не
запускались. Ожидаемые red-тесты уже включены в штатные команды CI:
такой head нельзя мержить. После разрешённого пользователем коммита нужны
повторные целевые логи на итоговом SHA. Commit/push и публикация в PR не
выполнялись.

## Workflow follow-up

- При явном поручении на коммит после review использовать Conventional Commit:
  `docs(openspec): specify warehouse CRUD` для planning-артефактов,
  `test(api): isolate e2e database` для изоляции e2e,
  `feat(api): add warehouse persistence` для миграции и
  `feat(api): add owner-scoped warehouse CRUD` для endpoint.
- Архивировать change только по явной просьбе после человеческого code review
  и фиксации scenario evidence.
