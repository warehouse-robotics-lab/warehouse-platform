# Проверки правок по ревью складов

Проверено 10.12.2026 по
[ревью StasKobles от 01.12.2026](https://github.com/warehouse-robotics-lab/warehouse-platform/pull/69#pullrequestreview-6135811002).
Ветка `feat/api-warehouse-crud`, HEAD
`6b153c8cda581719e55bdaf8a96b62221f99463f` **с незакоммиченными правками этого
ревью**. Это результаты рабочего дерева, а не утверждение, что новые правки
уже входят в указанный коммит. После коммита повторить команды и указать
итоговый SHA в PR. Коммит и публикация логов в GitHub не выполнялись.

Node.js `24.22.2`, pnpm `11.1.1`, Prisma Client `7.10.1`.
SHA-256 проверенного `apps/api/test/warehouses.integration-spec.ts`:
`6735001102875aca6437e3d807ed9b9518dd4d169d5206bbea41a9c8125d4be5`.

Все команды ниже запускаются из корня репозитория. Прогоны БД выполнялись
последовательно; общий setup пересоздал только выделенную схему из
`TEST_DATABASE_URL` и применил `20261113000000_add_user`. Перед прогонами
запущены Docker Desktop и сервис `postgres` из Compose; сервис оставлен
запущенным. Значения строк подключения в этот отчёт не включены.

## Существующий зелёный набор

```sh
pnpm --filter @warehouse/api test --runInBand --runTestsByPath src/app.controller.spec.ts src/config/env.validation.spec.ts src/prisma/database-url.spec.ts src/prisma/test-database-setup.spec.ts src/prisma/prisma.service.spec.ts
```

```text
Test Suites: 5 passed, 5 total
Tests:       46 passed, 46 total
Snapshots:   0 total
```

```sh
pnpm --filter @warehouse/api test:e2e test/app.e2e-spec.ts
```

```text
All migrations have been successfully applied.
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
Snapshots:   0 total
```

```sh
pnpm --filter @warehouse/api test:integration test/prisma.integration-spec.ts
```

```text
All migrations have been successfully applied.
Test Suites: 1 passed, 1 total
Tests:       14 passed, 14 total
Snapshots:   0 total
```

Каждая команда завершилась кодом `0`. Проверка двух адресов БД, включаемая
`RUN_DB_ALIAS_TEST=1`, в эти целевые прогоны не входила.

## Новые unit-тесты: ожидаемый red

```sh
pnpm --filter @warehouse/api test --runInBand --runTestsByPath src/warehouses/warehouse-validation.spec.ts src/warehouses/warehouses.service.spec.ts
```

```text
Test Suites: 2 failed, 2 total
Tests:       100 failed, 100 total
Snapshots:   0 total
Exit status 1
```

76 проверок валидации и 24 проверки сервиса падают на assertions результата
или HTTP-ошибки. Например, вместо `{ ok: true, value: ... }` получены
`{ ok: false, error: Error('parseWarehouseBody is not implemented') }` и
`Error('WarehousesService.create is not implemented')`; ожидание
`HttpException` также не выполнено. Заглушки ещё не реализуют проверяемое
поведение. Ошибок импорта, генерации клиента и необработанных Promise нет.

## Новые integration-тесты: ожидаемый red

```sh
pnpm --filter @warehouse/api test:integration test/warehouses.integration-spec.ts
```

```text
All migrations have been successfully applied.
FAIL test/warehouses.integration-spec.ts
  expect(received).toEqual(expected) // deep equality
  - Array [Object { "table_name": "Warehouse" }]
  + Array []
  at expectWarehouseTable (test/warehouses.integration-spec.ts:84:20)

Test Suites: 1 failed, 1 total
Tests:       14 failed, 14 total
Snapshots:   0 total
Exit status 1
```

У всех 14 тестов причина — отсутствующая таблица `Warehouse`, а не ошибка
подключения или обращение к отсутствующему delegate. Тела 13 модельных
тестов пока остановлены предварительной проверкой таблицы; их успешное
выполнение необходимо проверить после согласования тестов и реализации
модели/миграции. Red не доказывает корректность будущей миграции.

Дополнительно SQL новых проверок проверен на временной таблице в транзакции
с полным откатом. Запрос метаданных взят из самого тестового файла. Результат:

```text
PASS: raw SQL accepts 100 emoji code points
PASS: raw SQL rejects empty name with CHECK; Prisma code P2010
PASS: raw SQL rejects 101 emoji with CHECK; Prisma code P2010
PASS: exact test catalog SQL detects correct composite index
PASS: index assertion detects a missing index
PASS: index assertion detects incorrect sort directions
PASS: removing CHECK makes invalid inserts succeed (reject assertions detect it)
PASS: all temporary DDL rolled back; project migration remains absent
```

Это проверка SQL и чувствительности assertions, а не реализация или проверка
миграции проекта. Для повторения этой дополнительной диагностики в текущей
локальной сессии сохранён `/private/tmp/warehouse-review-sql-probe.cjs`;
обязательный воспроизводимый набор — integration-команда выше после миграции.

## Ограничения перед merge

В штатном CI `pnpm test` включает новые unit-тесты, а `test:integration` —
новый warehouse-набор. Этот head остаётся красным и **не готов к merge**.
Тесты и workflow не ослаблялись, пропуски новых тестов не добавлялись.

Для защищённых e2e нужен рабочий интерфейс текущего пользователя из #40.
Пока соответствующей части нет, сценарии владения, порядка отказов, CORS и
гонок уточнены в `tasks.md`, но не заявляются выполненными. Вся авторизация
не является условием начала этих тестов. До реализации CRUD требуется
совместное человеческое ревью спецификации и доступных тестов по ADR-002.

Полные локальные логи сохранены в `/private/tmp/warehouse-review-*.log`
(`green-unit`, `green-e2e`, `green-integration`, `red-unit`, `red-integration`,
`sql-probe`). Выше приведены целевые выдержки для ревью. Технические проверки
типа, линта и OpenSpec перечислены в связанном `tasks.md`.
