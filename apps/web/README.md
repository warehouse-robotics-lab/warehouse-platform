# Web

Пользовательское приложение на Next.js и TypeScript. Workspace-пакет — `@warehouse/web`.

Здесь будут страницы, формы, редактор карты и диспетчерская. Приложение использует компонент отрисовки склада из `@warehouse/warehouse-renderer`.

Код интерфейса лежит в `src` по Feature-Sliced Design:

- `src/app` — маршруты Next.js. Файлы `page.tsx` только подключают страницы из `src/_pages`. Файлы `layout.tsx` групп маршрутов собирают каркас из виджетов, например `src/app/(cabinet)/layout.tsx`.
- `src/_pages` — страницы.
- `src/widgets` — крупные блоки интерфейса: шапка `app-header` и каркас личного кабинета `cabinet-layout`.
- `src/shared` — общий UI-kit (компоненты shadcn/ui) и утилиты.

## Маршруты

- `/` — главная страница.
- `/warehouses` — страница «Мои склады» в каркасе личного кабинета (группа маршрутов `(cabinet)`).
- `/warehouses/demo/edit` — демо-редактор склада. Показывает локальную карту 20×20 со станциями, препятствием и роботом. Клик по клетке выделяет её и показывает координаты. Карта с API не загружается.

## Контракт авторизации

Web подключает общий пакет `@warehouse/contracts`. Его схемы, типы и валидаторы доступны
через реэкспорт `src/shared/lib/auth-contracts.ts`. Формы пока не используют этот модуль;
клиентский транспорт и интеграция с API в Change 1 не входят.

## Команды

Перед прямым запуском команд Web соберите оба workspace-пакета, если их каталогов `dist` ещё нет:

```sh
pnpm --filter @warehouse/contracts build
pnpm --filter @warehouse/warehouse-renderer build
```

Из корня репозитория:

```sh
pnpm --filter @warehouse/contracts build
pnpm --filter @warehouse/warehouse-renderer build
pnpm --filter @warehouse/web dev
pnpm --filter @warehouse/web build
pnpm --filter @warehouse/web typecheck
pnpm --filter @warehouse/web lint
```

Корневые `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck` и `pnpm test` через Turbo сначала собирают workspace-зависимости Web, включая `@warehouse/contracts` и `@warehouse/warehouse-renderer`. Прямые команды внутри `apps/web` этого не делают. После сборки продакшен-сервер стартует командой `pnpm --filter @warehouse/web start`.

Из каталога `apps/web` скрипты пакета вызываются напрямую. Перед `dev`, `build`, `typecheck`, `lint`, `test` и `start` сначала выполните обе команды сборки workspace-зависимостей из корня, затем:

```sh
pnpm dev
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm start
```

Сервер разработки открывается на `http://localhost:3000`. Команды `format` и `format:check` объявлены в корне репозитория. Из `apps/web` их запускают так: `pnpm -w format`.

## Переменные окружения

Для запуска, сборки и проверки типов переменные окружения не требуются.

Локальные значения храните в `apps/web/.env.local`. Этот файл не коммитится. Шаблон без обязательных переменных — `apps/web/.env.example`.

Для локальной проверки формы входа можно задать две переменные:

- `NEXT_PUBLIC_LOGIN_MOCK_RESULT` — результат тестовой отправки:
  `success`, `invalid-credentials` или `technical-error`. По умолчанию — `success`.
- `NEXT_PUBLIC_LOGIN_MOCK_DELAY_MS` — задержка ответа в миллисекундах:
  целое число от 0 до 10000. По умолчанию — 1500.

Если переменная не задана, используется её значение по умолчанию.
Пустая строка считается ошибкой настройки. После изменения переменных
перезапустите сервер разработки.
