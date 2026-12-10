# @warehouse/contracts

Общий контракт авторизации для `apps/api` и `apps/web`: Zod-схемы, TypeScript-типы,
коды ошибок, правила валидации и нормализация данных. Пакет не содержит HTTP-обработчиков
или клиентского транспорта.

## Команды

Из корня репозитория:

```sh
pnpm --filter @warehouse/contracts test
pnpm --filter @warehouse/contracts typecheck
pnpm --filter @warehouse/contracts build
pnpm --filter @warehouse/contracts lint
```

Схемы и типы импортируются из единой точки входа `@warehouse/contracts`. Runtime-валидаторы
`validateRegisterRequest` и `validateLoginRequest` возвращают нормализованные данные либо
тело ошибки из общего справочника.

## Границы

Пакет задаёт контракт данных, но не реализует регистрацию, вход, выход, сессии, cookie,
ограничение попыток или HTTP-обработчики. Формы и транспорт Web → API подключаются отдельно.
