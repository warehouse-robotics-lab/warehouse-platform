"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  WarehouseCanvas,
  toAnimationSlice,
  type RunView,
  type AnimationSlice,
} from "@warehouse/warehouse-renderer";
import { demoMap } from "@/shared/lib/demo-map";

const map = {
  ...demoMap,
  stations: [...demoMap.stations, { id: "start", x: 0, y: 1 }],
};
const pickupRoute = [
  { x: 1, y: 1 },
  { x: 1, y: 0 },
  { x: 2, y: 0 },
  { x: 3, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 1 },
];
const deliveryRoute = [
  { x: 5, y: 1 },
  { x: 6, y: 1 },
  { x: 7, y: 1 },
  { x: 8, y: 1 },
  { x: 8, y: 2 },
  { x: 8, y: 3 },
  { x: 7, y: 3 },
  { x: 6, y: 3 },
  { x: 5, y: 3 },
  { x: 4, y: 3 },
];
const pickup = pickupRoute[pickupRoute.length - 1];
const snapshots = [
  { tick: 2, position: { x: 0, y: 1 }, route: pickupRoute },
  { tick: 3, position: pickupRoute[0], route: pickupRoute.slice(1) },
  { tick: 8, position: pickup, route: [] },
  { tick: 9, position: pickup, route: deliveryRoute },
  ...deliveryRoute.map((position, index) => ({
    tick: 10 + index,
    position,
    route: deliveryRoute.slice(index + 1),
  })),
];
const stepIntervalMs = 500;
type Playback = {
  index: number;
  paused: boolean;
  moving: boolean;
  pendingPaint: boolean;
  elapsed: boolean;
  finished: boolean;
  snapshot: RunView;
  robots: AnimationSlice[];
};

function show(
  index: number,
  runId: string,
  previous: RunView | null,
): Playback {
  const { tick, position, route } = snapshots[index];
  const snapshot: RunView = {
    runId,
    tick,
    status: "running",
    robots: [{ id: "robot-1", status: "busy", position, route }],
  };
  const robots = toAnimationSlice(previous, snapshot, stepIntervalMs);
  const motion = robots[0].motion;
  return {
    moving: motion.kind === "tween" && motion.durationMs > 0,
    pendingPaint: false,
    elapsed: false,
    index,
    finished: false,
    paused: false,
    snapshot,
    robots,
  };
}

function advanceIfReady(value: Playback): Playback {
  if (value.paused || !value.elapsed || value.moving || value.pendingPaint)
    return value;
  return show(value.index + 1, value.snapshot.runId, value.snapshot);
}

export function WarehouseSimulation() {
  const [current, setCurrent] = useState<Playback | null>(null);
  const paused = current?.paused;
  const finished = current?.finished;
  const last = current?.index === snapshots.length - 1;
  const playing = !!current && !finished && !paused;
  const snapshot = current?.snapshot;
  useEffect(() => {
    if (!snapshot || !playing || last) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active)
        setCurrent((value) =>
          value?.snapshot === snapshot && !value.paused
            ? advanceIfReady({ ...value, elapsed: true })
            : value,
        );
    }, stepIntervalMs);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [snapshot, playing, last]);

  const pendingPaint = current?.pendingPaint;
  useEffect(() => {
    if (!pendingPaint) return;
    // Allow the arrival to paint even while paused or waiting for the timer.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setCurrent((value) =>
          value?.pendingPaint
            ? advanceIfReady({ ...value, pendingPaint: false })
            : value,
        );
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingPaint]);

  function start() {
    if (current && paused) {
      // Resume the timer while retaining the paused snapshot as the previous input.
      setCurrent({ ...current, paused: false });
      return;
    }
    setCurrent(show(0, crypto.randomUUID(), null));
  }
  function pause() {
    if (!current) return;
    const snapshot: RunView = { ...current.snapshot, status: "paused" };
    setCurrent({
      ...current,
      paused: true,
      elapsed: false,
      snapshot,
      robots: toAnimationSlice(current.snapshot, snapshot, stepIntervalMs),
    });
  }
  const control =
    "min-h-10 rounded-md border px-4 text-sm font-medium hover:bg-accent disabled:opacity-40";
  return (
    <div className="mx-auto max-w-[740px] space-y-3">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-title font-semibold">Доставка на складе</h1>
        <Link
          className="text-sm text-primary hover:underline"
          href="/warehouses/demo/edit"
        >
          Редактор склада
        </Link>
      </header>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2">
        <button
          className={control}
          disabled={playing || (last && !finished)}
          onClick={start}
        >
          Запуск
        </button>
        <button className={control} disabled={!playing} onClick={pause}>
          Пауза
        </button>
        <button
          className={control}
          disabled={!current}
          onClick={() => setCurrent(null)}
        >
          Сброс
        </button>
        <span role="status" className="ml-auto text-sm text-muted-foreground">
          {current
            ? `${finished ? "Завершено" : paused ? "Пауза" : "Команда"} · ${current.index + 1} из ${snapshots.length}`
            : "Готово к запуску"}
        </span>
      </div>
      <section
        aria-label="Карта склада"
        className="overflow-x-auto rounded-lg border bg-card pb-4"
      >
        <div className="mx-auto w-max pr-7 xl:[zoom:clamp(0.5,calc((100dvh_-_230px)/668px),1)]">
          {current ? (
            <WarehouseCanvas
              map={map}
              mode="simulation"
              runId={current.snapshot.runId}
              robots={current.robots}
              onMotionEnd={
                current.moving
                  ? () => {
                      setCurrent((value) =>
                        value?.snapshot === current.snapshot
                          ? {
                              ...value,
                              moving: false,
                              pendingPaint: !last,
                              finished: last,
                              paused: last ? false : value.paused,
                            }
                          : value,
                      );
                    }
                  : undefined
              }
            />
          ) : (
            <WarehouseCanvas map={map} />
          )}
        </div>
      </section>
    </div>
  );
}
