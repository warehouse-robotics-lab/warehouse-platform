import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WarehouseSimulation } from "./warehouse-simulation";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shows every arrival even when the timer outruns the frames", () => {
  vi.useFakeTimers();
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++id, fn);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const frame = () =>
    act(() => {
      for (const [key, fn] of [...frames]) {
        frames.delete(key);
        fn(performance.now());
      }
    });
  const { container } = render(<WarehouseSimulation />);
  const position = (x: number, y: number) => {
    const robot = container.querySelector('[data-konva="Circle"]')!;
    expect(JSON.parse(robot.getAttribute("data-props")!)).toMatchObject({
      x: 32 * x + 16,
      y: 32 * y + 16,
    });
  };
  fireEvent.click(screen.getByRole("button", { name: "Запуск" }));
  position(0, 1);
  wait(500);
  wait(250);
  frame();
  position(0.5, 1);
  wait(1500);
  position(0.5, 1);
  frame();
  position(1, 1);
  frame();
  frame();
  position(4, 1);
  wait(500);
  wait(500);
  for (const [i, [x, y]] of [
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
  ].entries()) {
    wait(1600);
    expect(screen.getByRole("status")).toHaveTextContent(
      `Команда · ${i + 5} из 14`,
    );
    frame();
    position(x, y);
    frame();
    frame();
  }
  expect(screen.getByRole("status")).toHaveTextContent("Завершено");
});
