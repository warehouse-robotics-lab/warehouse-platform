# Warehouse Renderer

Workspace-пакет `@warehouse/warehouse-renderer`. Библиотека рисует сетку склада для Web через Konva и react-konva — см. [ADR-004](../../docs/adr/004-warehouse-renderer-konva.md).

Публичный компонент — `WarehouseCanvas`. По умолчанию сетка 20×20. Размер клетки задан внутри пакета и наружу не передаётся. Сверху и слева стоят номера столбцов и строк, начиная с 1. При наведении на клетку подсвечиваются номер её столбца, номер её строки и тонкая рамка самой клетки. Компонент отображает препятствия, станции и роботов из карты. Выбор клетки контролируется вызывающим приложением.

## Подключение

В `package.json` приложения:

```json
{
  "dependencies": {
    "@warehouse/warehouse-renderer": "workspace:*"
  }
}
```

Импорт после сборки пакета:

```tsx
import { WarehouseCanvas } from "@warehouse/warehouse-renderer";

<WarehouseCanvas />
<WarehouseCanvas gridWidth={20} gridHeight={20} />
```

Web показывает этот компонент на `/warehouses/demo/edit`. Konva нужен браузер, поэтому страница подключает компонент с `ssr: false`.

## Карта и выбор

`WarehouseCanvas` принимает `map` с размерами `gridWidth`, `gridHeight`, массивом клеток `obstacles` и массивами `stations` и `robots` с полями `id`, `x`, `y`. Координаты отсчитываются от нуля. Размеры карты имеют приоритет над отдельными props размера.

При клике `onSelect` получает массив с одной клеткой. Вызывающее приложение передаёт `selection` с выбранной клеткой или пустой массив. Рамка обновляется только после изменения этого prop. Смена координат робота отображается сразу.

## Команды

Из корня репозитория:

```sh
pnpm --filter @warehouse/warehouse-renderer build
pnpm --filter @warehouse/warehouse-renderer test
pnpm --filter @warehouse/warehouse-renderer typecheck
pnpm --filter @warehouse/warehouse-renderer lint
```

`build` пишет JavaScript и объявления типов в `dist/`. Каталог `dist` не коммитится: перед запуском Web его нужно собрать. Корневые `pnpm build`, `pnpm typecheck` и `pnpm dev` делают это через Turbo до задач Web.
