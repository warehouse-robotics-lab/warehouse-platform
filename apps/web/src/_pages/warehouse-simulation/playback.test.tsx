import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import {
  toAnimationSlice,
  WarehouseCanvas,
} from "@warehouse/warehouse-renderer";
import { demoMap } from "@/shared/lib/demo-map";
import { WarehouseSimulation } from "./warehouse-simulation";

vi.mock("@warehouse/warehouse-renderer", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@warehouse/warehouse-renderer")>();
  return {
    ...original,
    WarehouseCanvas: vi.fn(() => null),
    toAnimationSlice: vi.fn(original.toAnimationSlice),
  };
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const button = (name: string) => screen.getByRole("button", { name });
const start = () => fireEvent.click(button("Запуск"));
const pause = () => fireEvent.click(button("Пауза"));
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const props = () => vi.mocked(WarehouseCanvas).mock.lastCall![0];
function check(
  previous: number | null,
  tick: number,
  kind: string,
  length: number,
  status = "running",
) {
  const project = vi.mocked(toAnimationSlice).mock;
  const [before, next, duration] = project.lastCall!;
  expect(before?.tick ?? null).toBe(previous);
  expect(next).toMatchObject({ tick, status });
  expect(duration).toBe(500);
  const canvas = props();
  if (canvas.mode !== "simulation") throw Error("missing simulation");
  expect(canvas.runId).toBe(next.runId);
  expect(canvas.robots).toBe(project.results.at(-1)?.value);
  expect(canvas.robots[0].motion.kind).toBe(kind);
  expect(canvas.robots[0].route).toHaveLength(length);
  expect(canvas.map.robots).toEqual([{ id: "robot-1", x: 0, y: 1 }]);
  return canvas;
}
const ticks = [2, 3, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
const firstRoute = [
  [1, 1],
  [1, 0],
  [2, 0],
  [3, 0],
  [4, 0],
  [4, 1],
].map(([x, y]) => ({ x, y }));
const secondRoute = [
  [5, 1],
  [6, 1],
  [7, 1],
  [8, 1],
  [8, 2],
  [8, 3],
  [7, 3],
  [6, 3],
  [5, 3],
  [4, 3],
].map(([x, y]) => ({ x, y }));
function routeAt(tick: number) {
  if (tick === 2 || tick === 3) return firstRoute.slice(tick - 2);
  return tick === 8 ? [] : secondRoute.slice(tick - 9);
}
function completeStep() {
  const canvas = props();
  if (canvas.mode === "simulation" && canvas.onMotionEnd)
    act(canvas.onMotionEnd);
  advance(1);
  if (canvas.mode === "simulation" && canvas.onMotionEnd) advance(32);
}
function advanceStep() {
  advance(499);
  completeStep();
}
function arrival() {
  const canvas = props();
  const onMotionEnd =
    canvas.mode === "simulation" ? canvas.onMotionEnd : undefined;
  if (!onMotionEnd) throw Error("missing final motion callback");
  return onMotionEnd;
}
it("adds a start station only to the simulation", () => {
  render(<WarehouseSimulation />);
  const stations = [
    { id: "pickup", x: 4, y: 1 },
    { id: "delivery", x: 4, y: 3 },
  ];
  expect(demoMap.stations).toEqual(stations);
  start();
  expect(props().map?.stations).toHaveLength(3);
  expect(props().map?.stations).toEqual(
    expect.arrayContaining([
      ...stations,
      expect.objectContaining({ x: 0, y: 1 }),
    ]),
  );
  expect(demoMap.stations).toEqual(stations);
});
it("plays snapshots through the renderer and restarts without mutating the map", () => {
  render(<WarehouseSimulation />);
  expect(button("Пауза")).toBeDisabled();
  expect(button("Сброс")).toBeDisabled();
  const map = structuredClone(props().map);
  advance(5000);
  expect(toAnimationSlice).not.toHaveBeenCalled();
  start();
  const first = check(null, 2, "snap", 6);
  expect(button("Запуск")).toBeDisabled();
  expect(first.robots[0].motion).toMatchObject({ at: { x: 0, y: 1 } });
  const route = first.robots[0].route;
  expect(route).toEqual(firstRoute);
  for (const [index, tick] of ticks.entries()) {
    if (!index) continue;
    const previous = ticks[index - 1];
    advance(499);
    expect(vi.mocked(toAnimationSlice).mock.lastCall![1].tick).toBe(previous);
    completeStep();
    const expected = routeAt(tick);
    const canvas = check(
      previous,
      tick,
      tick === 8 ? "snap" : "tween",
      expected.length,
    );
    expect(canvas.runId).toBe(first.runId);
    expect(canvas.robots[0].route).toEqual(expected);
    const station = { x: 4, y: 1 };
    const from =
      tick === 3
        ? { x: 0, y: 1 }
        : tick <= 10
          ? station
          : secondRoute[tick - 11];
    const to =
      tick === 3
        ? firstRoute[0]
        : tick === 9
          ? station
          : secondRoute[tick - 10];
    expect(canvas.robots[0].motion).toEqual(
      tick === 8
        ? { kind: "snap", at: station, finishCurrent: false }
        : { kind: "tween", from, to, durationMs: tick === 9 ? 0 : 500 },
    );
  }
  expect(props().map).toEqual(map);
  expect(button("Запуск")).toBeDisabled();
  advance(900);
  expect(screen.getByRole("status").textContent).not.toContain("Завершено");
  expect(button("Запуск")).toBeDisabled();
  act(arrival());
  expect(screen.getByRole("status").textContent).toContain("Завершено");
  expect(button("Пауза")).toBeDisabled();
  start();
  expect(check(null, 2, "snap", 6).runId).not.toBe(first.runId);
});
it("waits for arrival when paused on the last step", () => {
  render(<WarehouseSimulation />);
  start();
  for (let i = 1; i < ticks.length; i++) advanceStep();
  pause();
  expect(button("Запуск")).toBeDisabled();
  act(arrival());
  expect(screen.getByRole("status").textContent).toContain("Завершено");
  expect(button("Запуск")).toBeEnabled();
});
it("ignores arrival from a reset run", () => {
  render(<WarehouseSimulation />);
  start();
  for (let i = 1; i < ticks.length; i++) advanceStep();
  const stale = arrival();
  fireEvent.click(button("Сброс"));
  start();
  act(stale);
  expect(button("Запуск")).toBeDisabled();
  advance(500);
  check(2, 3, "tween", 5);
});
it.each(ticks.slice(0, -1).map((_, i) => i))(
  "pauses and resumes after command %i",
  (index) => {
    render(<WarehouseSimulation />);
    start();
    for (let i = 0; i < index; i++) advanceStep();
    pause();

    const tick = ticks[index];
    const paused = check(tick, tick, "snap", routeAt(tick).length, "paused");
    expect(paused.robots[0].motion).toMatchObject({ finishCurrent: true });
    expect(button("Пауза")).toBeDisabled();
    if (paused.mode === "simulation" && paused.onMotionEnd)
      act(paused.onMotionEnd);
    advance(5000);
    start();
    advance(499);
    expect(props()).toMatchObject({ robots: paused.robots });
    advance(1);
    check(
      tick,
      ticks[index + 1],
      tick === 3 ? "snap" : "tween",
      routeAt(ticks[index + 1]).length,
    );
    expect(vi.mocked(toAnimationSlice).mock.lastCall![0]?.status).toBe(
      "paused",
    );
  },
);
it.each(["moving", "paused", "finished"])("resets when %s", (state) => {
  render(<WarehouseSimulation />);
  start();
  advance(500);
  if (state === "paused") pause();
  if (state === "finished") {
    for (let i = 1; i < ticks.length - 1; i++) advanceStep();
    act(arrival());
    expect(button("Пауза")).toBeDisabled();
  }
  fireEvent.click(button("Сброс"));
  advance(5000);
  expect(props().mode).not.toBe("simulation");
  expect(button("Сброс")).toBeDisabled();
  start();
  check(null, 2, "snap", 6);
});
it("schedules a full interval after late delivery and ignores stale callbacks", () => {
  const timers = vi.spyOn(window, "setTimeout");
  const view = render(<WarehouseSimulation />);
  const pending = () =>
    timers.mock.calls.filter(([, ms]) => ms === 500).at(-1)![0] as () => void;
  start();
  const stale = pending();
  fireEvent.click(button("Сброс"));
  start();
  act(() => stale());
  check(null, 2, "snap", 6);
  const late = pending();
  vi.setSystemTime(Date.now() + 1800);
  act(() => late());
  check(2, 3, "tween", 5);
  advance(499);
  check(2, 3, "tween", 5);
  advance(1);
  completeStep();
  check(3, 8, "snap", 0);
  const next = pending();
  view.unmount();
  vi.mocked(toAnimationSlice).mockClear();
  act(() => next());
  expect(toAnimationSlice).not.toHaveBeenCalled();
});
