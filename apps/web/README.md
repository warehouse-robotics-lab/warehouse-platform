# Web

Пользовательское приложение на Next.js и TypeScript. Workspace-пакет — `@warehouse/web`.

Здесь будут страницы, формы, редактор карты и диспетчерская. Приложение использует компонент отрисовки склада из `@warehouse/warehouse-renderer`.

Код интерфейса лежит в `src` по Feature-Sliced Design:

- `src/app` — маршруты Next.js. Файлы `page.tsx` только подключают страницы из `src/_pages`. Файлы `layout.tsx` групп маршрутов собирают каркас из виджетов, например `src/app/(cabinet)/layout.tsx`.
- `src/_pages` — страницы.
- `src/widgets` — крупные блоки интерфейса: шапка `app-header` и каркас личного кабинета `cabinet-layout`.
- `src/shared` — общий UI-kit (компоненты shadcn/ui), общие компоненты форм и утилиты. Компоненты форм в `src/shared/ui`: `FormField` (подпись, поле и строка ошибки), `FormAlert` (общая ошибка формы), `SubmitButton` (кнопка отправки с ожиданием) и `PasswordInput` (поле пароля с кнопкой показа).

## Маршруты

- `/` — главная страница.
- `/warehouses` — страница «Мои склады» в каркасе личного кабинета (группа маршрутов `(cabinet)`).
- `/warehouses/demo/edit` — демо-редактор склада. Чтобы открыть редактор, запустите Web командой `pnpm --filter @warehouse/web dev` после сборки workspace-пакетов и перейдите на `http://localhost:3000/warehouses/demo/edit`. На сетке 20×20 можно размещать, переносить двумя кликами и удалять объекты. Правки автоматически записываются локальной заглушкой в память страницы. При перезагрузке или открытии новой вкладки редактор начинает с исходной демо-карты. Сервер API и сессия для этого маршрута не требуются.
- `/login` — вход вне каркаса кабинета. Форма отправляет данные локальному тестовому обработчику, а не в API. После успеха переход пока не выполняется.
- `/register` — регистрация вне каркаса кабинета. Форма отправляет данные локальному тестовому обработчику, а не в API. После успеха открывается `/warehouses`, сессия не создаётся.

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

Для формы регистрации — две такие же переменные:

- `NEXT_PUBLIC_REGISTRATION_MOCK_RESULT` — результат тестовой отправки:
  `success`, `email-taken` или `technical-error`. По умолчанию — `success`.
- `NEXT_PUBLIC_REGISTRATION_MOCK_DELAY_MS` — задержка ответа в миллисекундах:
  целое число от 0 до 10000. По умолчанию — 1500.

Если переменная не задана, используется её значение по умолчанию.
Пустая строка считается ошибкой настройки. После изменения переменных
перезапустите сервер разработки.

### Ручная проверка регистрации

1. Скопируйте шаблон из корня репозитория: `cp apps/web/.env.example apps/web/.env.local`.
2. В `apps/web/.env.local` раскомментируйте `NEXT_PUBLIC_REGISTRATION_MOCK_RESULT`
   и задайте нужный результат. Чтобы рассмотреть ожидание, увеличьте задержку,
   например `NEXT_PUBLIC_REGISTRATION_MOCK_DELAY_MS=5000`.
3. Перезапустите сервер разработки и откройте `http://localhost:3000/register`.
4. Отправьте корректно заполненную форму, например: имя «Анна», почта
   `anna@example.com`, пароль `Sklad-2026`.

| Значение результата | Что видно после отправки |
| --- | --- |
| `success` | Ожидание, затем `/warehouses`. Кнопка «Назад» не возвращает на форму. |
| `email-taken` | «Эта почта уже зарегистрирована» под полем почты, фокус в поле почты. |
| `technical-error` | «Не удалось создать аккаунт. Попробуйте ещё раз.» над кнопкой. |
| Неизвестное, например `succes` | Ошибка настройки видна сразу при открытии. Поля проверяются, обработчик не вызывается. |
