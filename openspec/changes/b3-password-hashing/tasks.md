# Tasks

Основание: согласованные `openspec/specs/user-credentials/spec.md` и
`openspec/specs/auth-api/spec.md`, план `Workflow follow-up` из архивного change
`2026-11-27-add-auth-api`, PR #61 и общие правила #75. Поведение не меняется; delta
spec пропущена через `skip_specs: true`. Порядок этапов — ADR-002: тесты → человеческое
согласование тестов → реализация → проверки.

## 1. Подготовка и согласование тестов

- [x] 1.1 Подготовить тесты `apps/api/src/config/env.validation.spec.ts` для значений по
      умолчанию `PASSWORD_ARGON2_MEMORY_KIB=19456`, `PASSWORD_ARGON2_TIME_COST=2` и
      `PASSWORD_ARGON2_PARALLELISM=1`, включая граничное положительное значение `1`, и
      отказа при нуле, отрицательном, нецелом, пустом или нечисловом значении. Проверка:
      тестовые сценарии соответствуют параметрам и их валидации в `design.md`,
      production-код не добавлен.
- [x] 1.2 Подготовить unit-тесты `apps/api/src/auth/password/password.service.spec.ts`:
      argon2id-хеш проверяется исходным паролем и отклоняет другой пароль; крайние пробелы
      и Unicode не нормализуются; короткий старый пароль не отклоняется по правилам
      регистрации; хеширование использует текущие параметры; хеш со старыми параметрами
      проходит проверку; `replacementHash` появляется только после успешной проверки
      устаревшего хеша и сам проходит проверку; одинаковые текущие параметры не требуют
      перехеширования; фиктивная проверка передаёт исходный пароль, повторно использует
      один хеш с текущими параметрами и всегда даёт отказ. Использовать сниженные параметры
      только в тестовой конфигурации.
      Проверка: тесты соответствуют требованиям `user-credentials`, не добавляют endpoint,
      обращение к БД или Redis и не включают production-код.
- [ ] 1.3 Передать целевые тесты и соответствие «сценарий → тест» на отдельное человеческое
      ревью. Не начинать реализацию до согласования. Проверка: в журнале ниже записаны
      reviewer, ссылка на согласование и просмотренная ревизия; замечания учтены.

## 2. Реализация компонента

- [ ] 2.1 Подключить согласованный планом #61 пакет `argon2` к `apps/api`; добавить три
      переменные `PASSWORD_ARGON2_*` с согласованными значениями по умолчанию и проверкой
      положительных целых чисел в `env.validation.ts`; обновить `apps/api/.env.example` и
      README API. При совмещении с B1 сохранить его Redis/`TRUSTED_ORIGINS` настройки.
      Проверка: тесты конфигурации проходят, `pnpm-lock.yaml` обновлён pnpm, документация
      перечисляет параметры и defaults.
- [ ] 2.2 Добавить экспортируемый `PasswordService` в `apps/api/src/auth/password/` и
      подключить модуль в API. Реализовать хеширование и проверку argon2id без изменения
      входной строки, фиктивный хеш на процесс и `replacementHash` только для успешной
      проверки с устаревшими параметрами; не обращаться к Prisma и не логировать пароль
      или хеш. Проверка: согласованные unit-тесты проходят; фиктивная проверка не может
      дать успешную аутентификацию и не появляются auth endpoint’ы.

## 3. Проверки интеграции

- [ ] 3.1 Выполнить целевые проверки API: тесты конфигурации и сервиса, полный
      `pnpm --filter @warehouse/api test`, `typecheck`, `lint`, `build` и корневой
      `pnpm format:check`. Проверка: все команды завершаются успешно; итоговый diff не
      содержит endpoint’ов, Redis-сессий, guard или полного сценария входа.
- [ ] 3.2 Проверить change командой
      `openspec validate b3-password-hashing --strict --no-interactive` и просмотреть
      итоговый состав файлов. Проверка: change валиден, `specs` имеет статус `skipped`,
      изменены только B3-артефакты и затронутые конфигурация/документация API.

## Журнал согласований

- **Соответствие сценариев и тестов:**
  - defaults, принятие минимального положительного целого `1` для каждого параметра,
    положительные целые и отклонение нуля, отрицательных, нецелых, пустых и нечисловых
    значений —
    `env.validation.spec.ts`: `uses the default Argon2id parameters`,
    `coerces positive integer Argon2id parameters` и `rejects invalid ... value ...`;
    существующие проверки defaults и coercion `PORT` также ожидают новые defaults;
  - Argon2id-хеш и исходный пароль — `password.service.spec.ts`:
    `creates an Argon2id hash that verifies the original password`, включая текущие
    параметры; `verifies an existing short password without reapplying registration rules`;
  - правильный/неправильный пароль — `accepts the matching password and rejects a different password`;
  - крайние пробелы без нормализации — `compares leading and trailing spaces without normalization`;
  - Unicode без нормализации — `does not normalize canonically equivalent Unicode password strings`;
  - устаревшие параметры, новый валидный хеш и отсутствие перехеширования при отказе —
    `returns a replacement hash only after verifying an outdated hash` и
    `does not return a replacement hash when an outdated hash rejects the password`;
  - актуальные параметры — `does not replace a hash that already uses the current parameters`;
  - фиктивная проверка с текущими параметрами и неизменным отказом —
    `runs the dummy check with current parameters and always rejects`; один dummy-хеш,
    повторно используемый при проверках, — `creates one dummy hash during initialization and reuses it`.
- **Спецификация:** не пересматривается; повторно используются требования, согласованные
  в PR #61. Reviewer/revision: см. журнал `openspec/changes/archive/2026-11-27-add-auth-api/tasks.md`.
- **Тесты:** ожидают отдельного человеческого ревью. Reviewer: —; ссылка: —;
  просмотренная ревизия: —.
- **Реализация:** не начиналась; заблокирована до согласования тестов.
