# Матрица «Scenario → тест»

Основание — [spec.md](specs/simulation-executor/spec.md) ревизии `63424ce`
и решения [design.md](design.md). Это план тестов для отдельного ревью по
[ADR-002](../../../docs/adr/002-ai-development-workflow.md): тестовые файлы
создаются после согласования матрицы, вместе с подключением ядра к
`apps/simulation`. Имена файлов и тестов ниже — контракт для будущих файлов.
До согласования тестов реализация не начинается.

## Предпосылки

- **Где.** Тесты лежат в `apps/simulation/test/`, по образцу
  `packages/simulation-core/test/`. Раннер выбирается на этапе исполняемых тестов
  (Q5); имена ниже не зависят от него.
- **Реальное ядро.** Исполнитель вызывает настоящие `createInitialState`,
  `applyControl` и `step` из `@warehouse/simulation-core`. Ядро не мокается.
- **Подсчёт вызовов ядра.** Для проверок «без вызова ядра» исполнитель получает
  набор функций ядра через параметр фабрики (по умолчанию — реальное ядро).
  Тест передаёт реальные функции в обёртке со счётчиком вызовов. Это требование
  тестируемости к интерфейсу из D1, его нужно подтвердить на ревью.
- **Управляемые часы.** `now()` возвращает значение тестовых часов, которое
  тест сдвигает вручную. `confirmationTimeoutMs = 1000` во всех тестах срока.
  Реального времени, таймеров и сети нет.
- **Без сети и БД.** Тесты не открывают портов и не обращаются к Redis,
  PostgreSQL и HTTP.
- **Чтение без побочных эффектов.** `closedRun(runId)` и счётчики `countingCore()`
  только читают данные и не запускают ленивую проверку срока. `view(warehouseId)`
  и любые другие операции со складом её запускают (D4). Поэтому в тестах срока
  результат проверяемой операции и `closedRun` сверяются сразу после неё, до
  `view()` и других операций со складом: иначе таймаут может вызвать сама
  проверка и скрыть ошибку проверяемой операции. Требование к `closedRun`
  нужно подтвердить на ревью.
- **Совпадение `transitionId`.** Тест не требует от исполнителя особой нумерации
  переходов. Он берёт `transitionId` текущего ожидающего перехода `run-2` из
  результата `step` и подаёт `confirm` и `reject` с этим `transitionId`, но
  с `runId: run-1`. Так воспроизводится опасный случай — совпали `transitionId`,
  отличается только `runId` — при любой схеме идентификаторов. Если исполнитель
  сопоставляет переход только по `transitionId`, он примет или отклонит переход
  `run-2`, и тест упадёт.

## Фикстуры

`test/fixtures.ts` не вызывает ядро и не вычисляет ожидаемые значения:

| Фикстура | Содержание |
| --- | --- |
| `deliveryInput(overrides?)` | Вход сквозного примера RFC-001: `warehouse-1`, `run-1`, `robot-1`, `task-1`, препятствия (2,1), (2,2) |
| `noPathToPickupInput()` | Тот же вход с препятствиями (3,1), (5,1), (4,0), (4,2) |
| `invalidInput()` | Вход, где `pickupStationId` и `deliveryStationId` совпадают |
| `expectedTicks` | Ожидаемые tick, позиции, статусы и фазы из документальных сценариев ядра: события на tick 1, 9, 13 |
| `manualClock(start = 0)` | Часы с `now()` и `advance(ms)` |
| `countingCore()` | Реальные функции ядра в обёртке со счётчиком вызовов по имени |
| `driveTo(executor, runId, tick)` | Доводит запуск до принятого tick ручными шагами с подтверждением каждого перехода |

`driveTo` — вспомогательная функция теста, а не часть исполнителя. Ожидаемые
значения для проверки берутся из `expectedTicks`, а не из результата исполнителя.

## Матрица

### `executor-core.test.ts` — использование ядра

| Scenario | Тест |
| --- | --- |
| Состояние исполнителя совпадает с последовательностью ядра | `matches direct core calls for every accepted state up to tick 13` |
| Требование: только публичное ядро | `adds no fields to the accepted state beyond SimulationState` |

### `executor-start.test.ts` — запуск и `runId`

| Scenario | Тест |
| --- | --- |
| Успешный запуск | `start creates a running state at tick 0 with a queued task and no pending transition` |
| Невалидный сценарий | `start returns INVALID_SCENARIO with core field and reason and creates no run` |
| Повторный запуск активного склада | `start on an active warehouse returns RUN_ALREADY_ACTIVE and keeps the run` |
| Повтор runId после сброса | `start with a closed runId returns RUN_ID_REUSED, then a new runId starts` |
| Повтор runId на другом складе | `start with an active runId on another warehouse returns RUN_ID_REUSED` |
| Требование: повтор закрытого `runId` на другом складе | `start with a closed runId on another warehouse returns RUN_ID_REUSED` |
| Требование: порядок проверок `start` | `RUN_ALREADY_ACTIVE is returned before RUN_ID_REUSED` |
| Требование: `RUN_ID_REUSED` без вызова ядра | `RUN_ID_REUSED does not call createInitialState` |

### `executor-step.test.ts` — ручной шаг

| Scenario | Тест |
| --- | --- |
| Шаг без событий принимается сразу | `a step without events is accepted immediately` |
| Шаг с событием ожидает подтверждения | `a step with events creates a pending transition and keeps the accepted state` |
| Шаг с событием ожидает подтверждения (повторный шаг) | `a step while a transition is pending returns ignored without calling the core` |
| Шаг без активного запуска | `a step without an active run returns ignored and creates no run` |
| Требование: шаг с чужим `runId` | `a step with another runId returns ignored and changes nothing` |

### `executor-confirmation.test.ts` — подтверждение, отказ, сигналы запуска

| Scenario | Тест |
| --- | --- |
| Подтверждение применяет переход один раз | `confirm accepts the transition once and a repeat returns duplicate` |
| Запоздалые сигналы после нового запуска (подтверждение и отказ) | `confirm and reject with runId run-1 and the run-2 transitionId return ignored and do not change run-2` |
| Запоздалые сигналы после нового запуска (шаг) | `a late step of run-1 returns ignored without calling the core while run-2 has no pending transition` |
| Требование: неизвестная пара `runId` + `transitionId` | `confirm and reject with an unknown transitionId return ignored` |
| Требование: неизвестный `transitionId` при ожидании | `confirm and reject with the active runId and an unknown transitionId return ignored and keep the pending transition` |
| Требование: правильная пара после запоздалого сигнала | `after a late confirm or reject, confirm with the correct pair applies the run-2 transition and the deferred command, and closedRun(run-1) is unchanged` |
| Отказ не публикует кандидат | `reject closes the run as aborted CONFIRMATION_REJECTED with the last accepted state` |
| Отказ не публикует кандидат (запоздалое подтверждение) | `confirm after reject returns ignored` |
| Отложенные команды при отказе и истечении (отказ) | `reject returns RUN_CLOSED for each deferred command in queue order` |
| Отложенные команды при отказе и истечении (результат запуска) | `the closed run result stores the deferred command results` |

Правильная пара после запоздалого сигнала: `run-1` закрыт, у `run-2` ожидающий
переход и отложенная `pause`, поставленная до запоздалого сигнала. Подаётся
`confirm` или `reject` с `runId: run-1` и `transitionId` перехода `run-2`, затем
`confirm` с `runId: run-2` и тем же `transitionId`. Проверяется, что переход `run-2`
принят один раз, `confirm` вернул исход отложенной `pause`, а `closedRun(run-1)`
равен сохранённому до сигналов.

### `executor-deadline.test.ts` — срок ожидания

| Scenario | Тест |
| --- | --- |
| Задержка в пределах срока | `confirm at 999 ms applies the transition` |
| Требование: срок от создания перехода | `the deadline counts from the pending transition, not from start` |
| Требование: срок второго перехода | `the second pending transition gets its own deadline from its creation` |
| Истечение срока (ленивая проверка) | `any warehouse operation at 1000 ms closes the run as CONFIRMATION_TIMEOUT` |
| Истечение срока (явная проверка) | `expireOverdue at 1000 ms closes the run as CONFIRMATION_TIMEOUT` |
| Истечение срока (запоздалое подтверждение) | `confirm after the timeout returns ignored` |
| Подтверждение ровно на сроке | `confirm exactly at the deadline is ignored because the timeout fires first` |
| Запоздалый сигнал ровно на сроке нового запуска | `a late run-1 confirm at the run-2 deadline closes run-2 by timeout and returns ignored` |
| Отложенные команды при отказе и истечении (явная проверка) | `expireOverdue returns RUN_CLOSED for each deferred command and closedRun stores them` |
| Отложенные команды при отказе и истечении (ленивая проверка) | `the operation that detects the timeout returns its own outcome and RUN_CLOSED for deferred commands, and closedRun stores them` |
| Требование: ожидание не зависит от других складов | `expireOverdue closes only warehouses whose deadline has passed` |

Срок от создания перехода: после `start` часы сдвигаются на 800 мс, затем шаг
создаёт ожидающий переход. Через 999 мс после шага (1799 мс от старта) переход
ещё подтверждается; в отдельном прогоне на 1000 мс после шага срабатывает таймаут.
Срок второго перехода: первый переход подтверждается на 500 мс, затем шаги до
следующего перехода создают второй; на 999 мс после его создания он ещё
подтверждается, хотя от первого перехода прошло больше 1000 мс.

### `executor-warehouses.test.ts` — независимость складов

| Scenario | Тест |
| --- | --- |
| Склад A ждёт, склад B продолжает | `warehouse B keeps stepping while warehouse A waits for confirmation` |
| Требование: отказ, истечение и сброс одного склада | `reject, timeout and reset on warehouse A do not change warehouse B` |

### `executor-control.test.ts` — пауза, продолжение, сброс, чужой `runId`

| Scenario | Тест |
| --- | --- |
| Шаг на паузе ничего не меняет | `a step while paused keeps tick, position, cargo and route; resume continues the delivery` |
| Требование: повторные `pause` и `resume` | `repeated pause and resume succeed without changes` |
| Пауза во время ожидания откладывается | `pause during a pending transition is deferred and applied after confirm` |
| Требование: очередь без сброса | `pause and resume during a pending transition are applied in order after confirm and the run stays running` |
| Сброс после завершённой доставки | `reset after delivery stores tick 13 and the completed outcome` |
| Сброс незавершённой доставки | `reset during delivery stores the interrupted outcome without events or core calls` |
| Требование: сброс после `NO_PATH` | `reset after a confirmed task_failed stores the failed outcome and tick 2 without a new event or core calls` |
| Запоздалый шаг после сброса | `step, pause, resume and confirm of a reset run do not change its result` |
| Сброс из очереди после подтверждения | `pause, reset and resume during task_completed: confirm applies tick 13, pause, completed reset and RUN_CLOSED resume` |
| Сброс из очереди после подтверждения (повтор подтверждения) | `a repeated confirm after the queued reset returns ignored` |
| Чужой runId отклоняется | `reset with another runId returns RUN_MISMATCH and keeps the run` |
| Требование: `pause` и `resume` с чужим `runId` | `pause on a running run and resume on a paused run with another runId return RUN_MISMATCH without changes or core calls` |
| Требование: чужой `runId` во время ожидания | `pause with another runId during a pending transition returns RUN_MISMATCH and is not deferred` |
| Требование: команды без активного запуска | `pause, resume and reset without an active run return NO_ACTIVE_RUN` |
| Требование: новый запуск после сброса | `a warehouse accepts a new start after reset` |

Чужой `runId` во время ожидания: порядок проверок — срок, затем `runId`, затем
очередь (D4). Команда с чужим `runId` сразу получает `RUN_MISMATCH`, не попадает
в очередь и не появляется в результатах следующего `confirm`.

Сброс после `NO_PATH`: запуск из `noPathToPickupInput()`, шаг назначения
и подтверждение `task_assigned`, шаг планирования и подтверждение `task_failed`
(принятое состояние tick 2, задание `failed`), затем `reset`. Проверяется, что
`closedRun` хранит исход `failed` и tick 2, `reset` не вернул событий, а счётчик
вызовов ядра не изменился.

### `local-run.test.ts` — локальный запуск

| Scenario | Тест |
| --- | --- |
| Завершённая доставка | `the local run shows transitions at ticks 1, 9 and 13 and ends with a completed task at tick 13` |
| Нет пути к получению | `the local run shows NO_PATH at tick 2 with task.phase failed and task.error.phase pickup` |
| Нет пути к получению (после ошибки) | `steps after NO_PATH create no transitions and keep the tick` |

Тесты выше проверяют структурированный результат сценария локального запуска.
Сломанную команду они не поймают, поэтому команда из README прогоняется отдельно:

### `local-run.command.test.ts` — команда из README

| Scenario | Тест |
| --- | --- |
| Завершённая доставка (команда) | `the README command exits with code 0 and prints a completed task at tick 13` |
| Нет пути к получению (команда) | `the README command prints NO_PATH at tick 2 with task.error.phase pickup` |

Тест запускает ровно ту команду, что описана в README, дочерним процессом без
сети и проверяет код выхода и ключевые строки вывода для обоих сценариев.
Команда и формат вывода фиксируются в README на этапе реализации.

## Как тесты обнаруживают нарушение

- Сравниваются полные значения: принятое состояние, признак ожидания, исход
  каждой операции и результат закрытого запуска. Частичные проверки полей
  не используются, чтобы не пропустить лишний переход или изменение tick.
- Проверки «без вызова ядра» сравнивают счётчик вызовов до и после операции.
- Запоздалые сигналы проверяются в состоянии, где их не может заблокировать
  что-то другое. Старый `confirm` и `reject` подаются с `transitionId` ожидающего
  перехода `run-2` и `runId: run-1`: без проверки `runId` они бы его приняли или
  отклонили.
  Старый `step` — когда у `run-2` нет ожидающего перехода: иначе его заблокировало
  бы само ожидание, даже без проверки `runId`.
- В тестах срока проверяемая операция и `closedRun` сверяются до `view()`
  и других операций со складом (раздел «Предпосылки»).
- Проверки «не меняет» сравнивают снимок наблюдаемого состояния до и после вызова.
- Порядок проверок (`RUN_ALREADY_ACTIVE` раньше `RUN_ID_REUSED`, срок раньше
  `runId`) проверяется входом, где применимы оба условия.
- На этапе исполняемых тестов добавляется калибровка: заведомо неверные tick,
  исход и порядок команд должны вызвать ошибку проверки, по образцу
  `harness.test.ts` ядра. До реализации новые тесты падают, ожидаемая причина
  падения — отсутствие исполнителя; она записывается в `tasks.md`.

## Вне матрицы

- Таймер, автоматические шаги, BullMQ/Redis, HTTP, публикация снимков,
  внешний контракт #36 — вне объёма change.
- Внутреннее устройство очереди и форма идентификаторов `transitionId`
  и `commandSeq` не проверяются: тесты используют значения из результатов
  операций.
