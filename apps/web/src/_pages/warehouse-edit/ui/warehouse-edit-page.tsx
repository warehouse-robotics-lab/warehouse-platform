"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  Bot,
  Box,
  MapPin,
  MousePointer2,
  Move,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { WarehouseCanvasView } from "./warehouse-canvas-view";
import {
  objectAt,
  objectLabels,
  useWarehouseEditor,
  type Tool,
} from "./use-warehouse-editor";

const placementTools = [
  ["pointer", "Указатель", MousePointer2],
  ["obstacles", objectLabels.obstacles, Box],
  ["stations", objectLabels.stations, MapPin],
  ["robots", objectLabels.robots, Bot],
] as const;
const legend = [
  ["stations", "rounded-sm bg-green-600"],
  ["obstacles", "rounded-sm bg-slate-700"],
  ["robots", "rounded-full bg-orange-600"],
] as const;

export function WarehouseEditPage() {
  const {
    draft,
    tool,
    selected,
    source,
    error,
    saving,
    choose,
    select,
    clearSelection,
  } = useWarehouseEditor();
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !canvas.current?.contains(event.target)
      )
        clearSelection();
    }
    document.addEventListener("click", outside, true);
    return () => document.removeEventListener("click", outside, true);
  }, [clearSelection]);
  const group = draft && selected && objectAt(draft.map, selected);
  const controlClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";
  function toolButton(value: Tool, label: string, Icon: LucideIcon) {
    return (
      <button
        key={value}
        type="button"
        className={controlClass}
        aria-pressed={tool === value}
        onClick={() => choose(value)}
      >
        <Icon size={16} aria-hidden />
        {label}
      </button>
    );
  }
  return (
    <div className="mx-auto flex w-full min-w-0 flex-col gap-2 xl:max-w-[calc(max(884px,min(100dvh_-_230px,668px)_+_310px))]">
      <header className="flex min-h-14 items-center justify-between gap-4">
        <div>
          <h1 className="text-title font-semibold">
            {draft?.name ?? "Редактор склада"}
          </h1>
          <p className="text-sm text-muted-foreground">
            <span>Владелец</span> · Редактирование
          </p>
        </div>
        <Link
          href="/warehouses"
          className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={16} aria-hidden />
          Мои склады
        </Link>
      </header>
      {draft || error ? (
        <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_264px]">
          <div className="min-w-0 space-y-2">
            {draft && (
              <div
                role="group"
                aria-label="Инструменты карты"
                className="flex flex-wrap items-center gap-1 rounded-lg border bg-card p-1"
              >
                {placementTools.map(([value, label, icon]) =>
                  toolButton(value, label, icon),
                )}
                <button
                  type="button"
                  className={controlClass + " ml-auto"}
                  onClick={() => choose("pointer")}
                >
                  <X size={16} aria-hidden />
                  Отменить
                </button>
              </div>
            )}
            <section
              aria-label="Карта склада"
              className="overflow-x-auto rounded-lg border bg-card pb-4 pl-0.5"
            >
              <div className="mx-auto w-max pr-7 xl:[zoom:clamp(0.5,calc((100dvh_-_230px)/668px),1)]">
                <div ref={canvas}>
                  <WarehouseCanvasView
                    map={draft?.map}
                    selection={selected ? [selected] : []}
                    onSelect={draft ? select : undefined}
                  />
                </div>
              </div>
            </section>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {saving && (
              <p role="status" className="text-sm text-muted-foreground">
                Сохранение…
              </p>
            )}
          </div>
          {draft && (
            <aside className="space-y-5 rounded-lg border bg-card p-5">
              <section aria-label="Сведения об объекте" className="space-y-2">
                <h2 className="text-section font-semibold">
                  Сведения об объекте
                </h2>
                {selected ? (
                  <div className="space-y-1 text-sm">
                    {group && (
                      <p className="font-medium">{objectLabels[group]}</p>
                    )}
                    <p>
                      Столбец {selected.x + 1} · Строка {selected.y + 1}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Клетка не выбрана
                  </p>
                )}
              </section>
              <div className="grid gap-2 border-t pt-5">
                {toolButton("move", "Переместить", Move)}
                {toolButton("delete", "Удалить", Trash2)}
                {tool === "move" && (
                  <p className="text-sm text-muted-foreground">
                    {source
                      ? "Выберите свободную клетку назначения"
                      : "Выберите объект для переноса"}
                  </p>
                )}
              </div>
              <section className="space-y-3 border-t pt-5">
                <h2 className="font-semibold">На карте</h2>
                <ul className="space-y-2 text-sm">
                  {legend.map(([key, marker]) => (
                    <li key={key} className="flex items-center gap-3">
                      <span aria-hidden className={"size-4 " + marker} />
                      {objectLabels[key]}
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          )}
        </div>
      ) : (
        <p role="status">Загрузка карты</p>
      )}
    </div>
  );
}
