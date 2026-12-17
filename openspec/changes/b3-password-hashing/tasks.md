# Tasks

Основание: согласованные `openspec/specs/user-credentials/spec.md` и
`openspec/specs/auth-api/spec.md`, план `Workflow follow-up` из архивного change
`2026-11-27-add-auth-api`, PR #61 и общие правила #75. Требования к пользовательским
сценариям не меняются; уточняется валидация конфигурации Argon2: `memoryCost` должен быть
не меньше `8 × parallelism`. Delta spec пропущена через `skip_specs: true`, поскольку
изменение не добавляет пользовательскую capability и не меняет контракты авторизации.
Порядок этапов — ADR-002: тесты → человеческое согласование тестов → реализация → проверки.

## 1. Подготовка и согласование тестов

- [x] 1.1 Подготовить тесты `apps/api/src/config/env.validation.spec.ts` для значений по
      умолчанию `PASSWORD_ARGON2_MEMORY_KIB=19456`, `PASSWORD_ARGON2_TIME_COST=2` и
      `PASSWORD_ARGON2_PARALLELISM=1`; положительных целых значений; принятия сочетаний
      `memoryCost = 8 × parallelism` и отказа для сочетаний ниже границы, включая значения
      по обе стороны границы при разных `parallelism`; отказа при нуле, отрицательном,
      нецелом, пустом или нечисловом значении. Проверка: сценарии соответствуют параметрам
      и их валидации в `design.md`, production-код не добавлен.
- [x] 1.2 Подготовить unit-тесты `apps/api/src/auth/password/password.service.spec.ts`:
      argon2id-хеш проверяется исходным паролем и отклоняет другой пароль; крайние пробелы
      и Unicode не нормализуются; короткий старый пароль не отклоняется по правилам
      регистрации; при хешировании разложенной Unicode-формы только она проверяется
      независимым `argon2.verify`; хеширование использует текущие параметры; отдельно
      проверяется перехеширование при изменении каждого из `m`, `t` и `p`;
      `replacementHash` появляется только после успешной проверки устаревшего хеша и сам
      проходит проверку; при отказе и актуальных параметрах новый хеш не вычисляется;
      фиктивная проверка передаёт исходный пароль, повторно использует один Argon2id-хеш
      с текущими параметрами и всегда даёт отказ независимо от результата `argon2.verify`.
      Использовать сниженные параметры только в тестовой конфигурации.
      Проверка: тесты соответствуют требованиям `user-credentials`, не добавляют endpoint,
      обращение к БД или Redis и не включают production-код.
- [x] 1.3 Передать целевые тесты и соответствие «сценарий → тест» на отдельное человеческое
      ревью. Не начинать реализацию до согласования. Проверка: в журнале ниже записаны
      reviewer, ссылка на согласование и просмотренная ревизия; замечания учтены.

## 2. Реализация компонента

- [x] 2.1 Подключить согласованный планом #61 пакет `argon2` к `apps/api`; добавить три
      переменные `PASSWORD_ARGON2_*` с согласованными значениями по умолчанию и проверкой
      положительных целых чисел и `memoryCost >= 8 × parallelism` в `env.validation.ts`;
      обновить `apps/api/.env.example` и README API. При совмещении с B1 сохранить его
      Redis/`TRUSTED_ORIGINS` настройки.
      Проверка: тесты конфигурации проходят, `pnpm-lock.yaml` обновлён pnpm, документация
      перечисляет параметры и defaults.
- [x] 2.2 Добавить экспортируемый `PasswordService` в `apps/api/src/auth/password/` и
      подключить модуль в API. Реализовать хеширование и проверку argon2id без изменения
      входной строки, фиктивный хеш на процесс и `replacementHash` только для успешной
      проверки с устаревшими параметрами; не обращаться к Prisma и не логировать пароль
      или хеш. Проверка: согласованные unit-тесты проходят; фиктивная проверка не может
      дать успешную аутентификацию и не появляются auth endpoint’ы.

## 3. Проверки интеграции

- [x] 3.1 Выполнить целевые проверки API: тесты конфигурации и сервиса, полный
      `pnpm --filter @warehouse/api test`, `typecheck`, `lint`, `build` и корневой
      `pnpm format:check`. Проверка: все команды завершаются успешно; итоговый diff не
      содержит endpoint’ов, Redis-сессий, guard или полного сценария входа.
- [x] 3.2 Проверить change командой
      `openspec validate b3-password-hashing --strict --no-interactive` и просмотреть
      итоговый состав файлов. Проверка: change валиден, `specs` имеет статус `skipped`,
      изменены только B3-артефакты и затронутые конфигурация/документация API.

## Журнал согласований

- **Соответствие сценариев и тестов:**
  - defaults, положительные целые и отклонение нуля, отрицательных, нецелых, пустых и
    нечисловых значений; граница `memoryCost = 8 × parallelism` и недопустимые сочетания
    ниже неё —
    `env.validation.spec.ts`: `uses the default Argon2id parameters`,
    `coerces positive integer Argon2id parameters`, `accepts memoryCost=%s KiB at the 8 ×
    parallelism boundary ...`, `rejects memoryCost=%s KiB below the 8 × parallelism
    boundary ...` и `rejects invalid ... value ...`;
    существующие проверки defaults и coercion `PORT` также ожидают новые defaults;
  - Argon2id-хеш и исходный пароль — `password.service.spec.ts`:
    `creates an Argon2id hash that verifies the original password`, включая текущие
    параметры; `verifies an existing short password without reapplying registration rules`;
  - правильный/неправильный пароль — `accepts the matching password and rejects a different password`;
  - крайние пробелы без нормализации — `compares leading and trailing spaces without normalization`;
  - Unicode без нормализации при проверке и при хешировании —
    `does not normalize canonically equivalent Unicode password strings` и
    `hashes decomposed Unicode as-is without normalizing it to NFC`;
  - устаревшие параметры по отдельности для `m`, `t` и `p`, новый валидный хеш и отсутствие
    его вычисления при отказе или актуальных параметрах — `returns a replacement hash when
    only $parameter is outdated`, `does not return a replacement hash when an outdated hash
    rejects the password` и `does not replace a hash that already uses the current parameters`;
  - фиктивная проверка с текущими параметрами, Argon2id-хешем и отказом при обоих
    результатах `argon2.verify` — `always rejects the dummy check when argon2.verify returns %s`;
    один хеш, созданный при инициализации и не пересоздаваемый после двух проверок, —
    `creates one Argon2id dummy hash on init and reuses it for two checks`.
- **Основные спецификации:** `user-credentials` и `auth-api` не изменены; поведение пароля
  повторно использует требования, согласованные в PR #61. Дизайн B3 уточнён: конфигурация
  memory/parallelism должна соблюдать `memoryCost >= 8 × parallelism`. Reviewer/revision
  требований PR #61: см. журнал `openspec/changes/archive/2026-11-27-add-auth-api/tasks.md`.
- **Согласование тестов B3/#85:** получено от пользователя по результатам
  кросс-ревью; согласованная ревизия —
  `c2d6a92354d5754f889d74165a9b6a5df2467b61`. В ревью подтверждены проверки
  настроенных `timeCost`/`parallelism` против defaults и сохранения исходного
  пароля при перехешировании.
- **Тесты:** согласованы; реализация разрешена только в объёме B3, без auth
  endpoint’ов и Redis-сессий.
- **Тестовая адаптация при реализации:** `jest.spyOn` заменён делегирующими
  Jest-моками для `argon2.hash` и `argon2.verify`, поскольку экспорты
  `argon2@0.45.3` неизменяемы; сценарии и утверждения согласованных тестов сохранены.
- **Реализация:** завершена и ожидает человеческого ревью.
