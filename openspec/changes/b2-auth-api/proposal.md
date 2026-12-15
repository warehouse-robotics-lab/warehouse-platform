# Proposal

## Why

Регистрация, вход, выход и получение текущего пользователя требуют общего формата
ошибок и согласованных проверок HTTP-запроса. B2 из [#84] и [плана API авторизации]
готовит этот механизм для B6–B8.

## What Changes

- Добавить HTTP-тесты для единого тела ошибок, маршрутизации, разбора тела и валидации,
  `Cache-Control: no-store` и проверки источника всех зарегистрированных `POST`, `PUT`,
  `PATCH` и `DELETE`, включая маршруты вне `/auth`. Охват подтверждён в [ответе в #84].
- После ревью тестов подключить общий механизм в `apps/api` и использовать список
  `TRUSTED_ORIGINS` из B1 ([#83]).

## Capabilities

### New Capabilities

Новых требований нет.

### Modified Capabilities

Применяются согласованные [auth-api], [user-credentials] и [user-session] из [PR #61].
Подтверждённый охват CSRF совпадает с `auth-api`.

## Impact

Этап тестов затрагивает `apps/api`. Рабочие обработчики, хеширование, сессии, лимиты,
CORS и preflight (`OPTIONS`) принадлежат другим задачам.

[#84]: https://github.com/warehouse-robotics-lab/warehouse-platform/issues/84
[#83]: https://github.com/warehouse-robotics-lab/warehouse-platform/issues/83
[ответе в #84]: https://github.com/warehouse-robotics-lab/warehouse-platform/issues/84#issuecomment-7716232209
[PR #61]: https://github.com/warehouse-robotics-lab/warehouse-platform/pull/61
[плана API авторизации]: ../archive/2026-11-27-add-auth-api/tasks.md#2-workflow-follow-up
[auth-api]: ../../specs/auth-api/spec.md
[user-credentials]: ../../specs/user-credentials/spec.md
[user-session]: ../../specs/user-session/spec.md
