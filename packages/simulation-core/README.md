# Simulation Core — тесты первой версии

Workspace-пакет `@warehouse/simulation-core`, ESM / TypeScript 5.9.3.
Текущий этап — [#44](https://github.com/warehouse-robotics-lab/warehouse-platform/issues/44):
исполняемые тесты по согласованной спецификации, без реализации поведения ядра.
Основание — ревизия спецификации `c079f72`, [OpenSpec](../../openspec/changes/define-simulation-core-v1-behavior/specs/simulation-core/spec.md),
[RFC-001](../../docs/rfc/001-simulation-v1.md), [ADR-002](../../docs/adr/002-ai-development-workflow.md)
и границы [ADR-003](../../docs/adr/003-module-interaction.md).

## Запуск из корня

Используйте Node.js из `.nvmrc` и pnpm из `packageManager`. Redis, API, БД,
переменные окружения и таймер Simulation не требуются.

```sh
pnpm install --frozen-lockfile
pnpm --filter @warehouse/simulation-core lint
pnpm --filter @warehouse/simulation-core typecheck
pnpm --filter @warehouse/simulation-core build
pnpm --filter @warehouse/simulation-core test:harness
pnpm --filter @warehouse/simulation-core test
```

Тесты исполняются Jest 30 через ts-jest, как в существующем API. Используются
те же диапазоны версий Jest/ts-jest, а lockfile сохраняет уже установленные
версии проекта. Пакет остаётся ESM: скрипт запускает Jest с
`--experimental-vm-modules`, аналогично integration/e2e-скриптам API.
Node может выводить предупреждение об экспериментальном VM Modules — это
не ошибка теста. TypeScript преобразуется ts-jest без подключения tsx.

`jest.config.mjs` выбирает все `test/**/*.test.ts`, настраивает ESM, разрешение
относительных импортов .js к исходникам .ts и восстановление моков. Импорты
`test`, `expect`, `jest` явные, из @jest/globals; глобалы Jest не внедряются.
Корневой `pnpm test` также запускает этот пакет через Turbo.

## Ожидаемый результат текущего этапа

- lint, typecheck, build и `test:harness` должны проходить.
- Полный `test` сейчас **должен завершаться с кодом 1**: проверки поведения
  доходят до явного `Not implemented: <operation> (#45)`.
- Это красный этап test-first, а не готовое ядро и не подтверждение корректности
  будущей реализации. Нет skip/todo, перехвата ошибок для зелёного результата
  или отдельного имитатора ядра.
- В текущем наборе 163 проверки: 5 проверок обвязки проходят, 158 проверок
  поведения ожидаемо падают. Сопоставление со спецификацией — [TESTING.md](TESTING.md).
- Корневой `pnpm test` и CI job Test также будут красными из-за этого пакета.
  Runner и CI не отключаются. Порядок принятия красного test-first PR нужно
  согласовать с командой; этот PR не заявляет зелёную реализацию.

Jest показывает названия отдельных проверок и итог по каждому файлу.
Дополнительные параметры можно передавать скрипту, например:

```sh
pnpm --filter @warehouse/simulation-core test --json --outputFile=/tmp/simulation-core-tests.json
```

Проверки не полагаются на параллельное исполнение; включён runInBand.
Моки Date.now/Math.random/fetch задаются через jest.spyOn и восстанавливаются
между тестами настройкой restoreMocks. Ожидаемые состояния и данные не изменены
при переносе с node:test.

## Граница интерфейса и реализации

`src/types.ts` задаёт доменные типы для обсуждения тестов. `src/index.ts`
содержит только необходимые объявления `createInitialState`, `findRoute`,
`applyControl`, `step`: все они бросают Not implemented, без ветвлений,
валидации, BFS, присваивания заданий или переходов состояния.
Имя `findRoute` и вложенность доменных типов конкретизируют оставленные RFC
детали интерфейса и подлежат ревью тестового PR; это не контракт API/renderer.

`createInitialState` и `findRoute` получают unknown, поскольку ошибки типов
являются частью их поведения. Управление получает только pause/resume.
Публичный step принимает валидное состояние ядра или его копию по значениям;
произвольные повреждённые состояния не передаются в него.

Для Q4 есть неэкспортируемая из пакета точка `src/internal/transition.ts`:
только внутренние фикстуры нулевого участка. Публичный step с ними не вызывается.
Это минимальная тестовая граница, а не требование разбиения будущих классов;
при #45 её можно реорганизовать, сохранив проверяемое поведение и ревью тестов.

`build` компилирует только src в dist с декларациями типов, но не реализует
поведение. Тесты и фикстуры в сборку не включаются. Приложение Simulation пока
не подключает пакет. Нет сетевых подключений и скрытого состояния.

## Следующий этап

Взаимное ревью, затем отдельное согласование тестов тимлидом с указанием SHA
по ADR-002. Только после этого #45 реализует поведение под этими тестами.
Sync/archive change сейчас не выполняются.
