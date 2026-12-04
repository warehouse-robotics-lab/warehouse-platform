# Tasks

Change 1 из плана `Workflow follow-up` (архив `2026-11-27-add-auth-api`). Спецификация
согласована в PR #61; заново не пересматривается. Порядок этапов — ADR-002: тесты →
человеческое ревью → реализация → проверки.

## 1. Подготовка change

- [x] 1.1 Создать `add-auth-contracts` с `skip_specs: true`: новых требований нет,
      реализуются `auth-api`, `user-credentials` и `user-session`.
      Проверка: `openspec validate add-auth-contracts --strict --no-interactive`.
- [x] 1.2 Зафиксировать границы Change 1 в `proposal.md` и `design.md`, сослаться на
      согласованные спецификации и решения 3, 4, 6, 14 без копирования истории ревью.
      Проверка: в документах есть ссылки и явный список Non-Goals.

## 2. Тесты контракта

- [x] 2.1 Создать тестовые файлы `@warehouse/contracts` на этапе apply:
      `packages/contracts/test/register-validation.test.ts`,
      `packages/contracts/test/login-validation.test.ts`,
      `packages/contracts/test/field-rules.test.ts`,
      `packages/contracts/test/error-contract.test.ts`.
      Проверка: тесты покрывают допустимые значения, границы, частичное тело против
      неверного типа, обязательные и лишние поля, login против register, Unicode-границы,
      нормализацию email и имени, граничные примеры после нормализации, сохранение
      пароля, точные тела ошибок (409, оба варианта 400, оба кода 429 для входа),
      структуру ошибок и отсутствие пароля, хеша и ID сессии в ответе. «Ровно один `@`» и отказ от `+00:00` в обязательные тесты не входят.
- [x] 2.2 Создать тест генерации OpenAPI `apps/api/src/openapi/auth-openapi.spec.ts` на
      этапе apply.
      Проверка: тест проверяет четыре адреса, методы, схемы запросов/ответов, статусы,
      заголовки `Cache-Control`, `Retry-After`, `Allow`, привязку статусов к точным
      схемам ошибок, cookie-аутентификацию и перевыдачу/сброс cookie, описание
      нормализации вместо сырых лимитов длины, пример `createdAt` с `Z` и пометку
      «контракт без реализации».
      Тест проверяет только документ; поведение B1–B9 не проверяется.
- [x] 2.3 Подготовить матрицу `test-matrix.md` со связью применимых Scenario и тестов.
      Проверка: у каждого применимого сценария есть файл и имя теста; B1–B9 и F1–F7
      вынесены в раздел «Вне Change 1» без тестов; CORS не заявлен как тест Change 1.
- [x] 2.4 Передать тесты и матрицу Стасу на человеческое ревью. До согласования
      продуктовую реализацию не начинать.
      Проверка: запись о согласовании в журнале ниже (имя, ссылка, ревизия).

> Матрица 2.3 — план ревью, а не замена тестам. Тестовые файлы 2.1–2.2 создаются и
> запускаются на этапе apply; без них этап 2 не считается закрытым.

## 3. Реализация

- [x] 3.1 Создать пакет `@warehouse/contracts`: `package.json`, `tsconfig*`, ESLint,
      `src/index.ts`, схемы, типы, справочник ошибок, правила полей и валидаторы из
      `design.md`.
      Проверка: `pnpm --filter @warehouse/contracts test` проходит.
- [x] 3.2 Собрать OpenAPI в `apps/api/src/openapi/auth-openapi.ts` из схем пакета через
      `z.toJSONSchema`; подключить `@nestjs/swagger` и `/docs`, `/docs-json` в
      `main.ts` без фиктивных auth-контроллеров. Статусы и заголовки только
      документируются; поведение B1–B9 не реализуется. Версия `@nestjs/swagger`
      совместима с Nest 11 и фиксируется в общем lockfile.
      Проверка: `pnpm --filter @warehouse/api test` проходит, включая OpenAPI-тест.
- [x] 3.3 Подключить `@warehouse/contracts` к API и Web через `workspace:*`, настроить
      порядок сборки в `turbo.json`, добавить тонкий реэкспорт в Web.
      Проверка: `pnpm --filter @warehouse/api typecheck`,
      `pnpm --filter @warehouse/web typecheck` и сборка обоих проходят.
- [x] 3.4 Обновить README пакета, API и Web; зафиксировать, что формы и транспорт не
      подключены.
      Проверка: README описывает команды, `/docs`, `/docs-json` и границы Change 1.
- [x] 3.5 Проверить diff: нет чужих изменений, нет реализации B1–B9/F1–F7, версии
      инструментов взяты из проекта, lockfile обновлён через pnpm.
      Проверка: `git diff` просмотрен, состав файлов соответствует Change 1.

## 4. Проверки и PR

- [x] 4.1 Выполнить целевые проверки и записать точные команды и результаты:
      `pnpm --filter @warehouse/contracts test`,
      `pnpm --filter @warehouse/contracts typecheck`,
      `pnpm --filter @warehouse/contracts build`,
      `pnpm --filter @warehouse/contracts lint`,
      `pnpm --filter @warehouse/api test`,
      `pnpm --filter @warehouse/api typecheck`,
      `pnpm --filter @warehouse/api build`,
      `pnpm --filter @warehouse/web typecheck`,
      `pnpm --filter @warehouse/web build`,
      `pnpm lint`, `pnpm format:check`.
      Проверка: команды сверены с `package.json`; результаты и SHA записаны в PR.
- [x] 4.2 Выполнить `openspec validate add-auth-contracts --strict --no-interactive`
      после правок артефактов.
      Проверка: команда завершается без ошибок.
- [x] 4.3 Подготовить небольшой PR к ревью. Если Swagger существенно увеличит объём,
      согласовать выделение в PR 1b; scope молча не расширять.
      Проверка: PR содержит назначение, связанный change, команды проверок и их
      результаты.

## 5. Исправления по замечаниям ревью

- [x] 5.1 Добавить `^build` в scoped-задачу `@warehouse/api#dev`.
      Проверка: dry-run `pnpm exec turbo run dev --filter=@warehouse/api --dry=json`
      показывает `@warehouse/contracts#build` в зависимостях `@warehouse/api#dev`.
- [x] 5.2 Ограничить коды `VALIDATION_FAILED` по полям, разрешать `REQUIRED` только
      отдельно и проверить сортировку на допустимой паре кодов пароля; добавить
      негативные проверки схемы и фабрики.
      Проверка: тесты Contracts проходят.
- [x] 5.3 Использовать `example` в Schema Object и добавить валидацию итогового
      OpenAPI-документа 3.0.
      Проверка: целевой тест OpenAPI проходит с `@apidevtools/swagger-parser`.
- [x] 5.4 Исключать из специальных символов только `\p{L}`, `\p{Nd}` и `U+0020`.
      Проверка: регрессионный тест принимает пароль `Ab1cdef²`.
- [x] 5.5 Обновить дизайн и матрицу тестирования, выполнить целевые проверки.
      Проверка: тесты Contracts — 75/75; тест OpenAPI — 28/28; typecheck, lint,
      format и строгая проверка OpenSpec выполнены.

## Журнал согласований

- **Спецификация.** Согласована в PR #61 (Таня, Юра, Стас), просмотренная ревизия
  `7380d19`. Основание: `openspec/changes/archive/2026-11-27-add-auth-api/tasks.md`,
  журнал согласований. Повторно не пересматривается.
- **Тесты.** Согласованы Стасом в review-комментарии, процитированном в запросе на реализацию; просмотренная ревизия — `35a08f1` (HEAD ветки на момент начала реализации). Исправления проверок cookie разрешены без отдельного раунда ревью.
- **Реализация.** Выполнена локально; целевые проверки пройдены. Изменения ожидают публикации в PR.
