import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  WarehouseCanvas,
  type AnimationSlice,
  type Cell,
  type RobotMotion,
} from "./index.js";
import { CELL_SIZE_PX } from "./consts.js";
vi.mock("react-konva", () => import("./react-konva-mock.js"));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const a = { x: 0, y: 1 },
  b = { x: 1, y: 1 },
  c = { x: 1, y: 0 },
  d = { x: 4, y: 1 };
const map = {
  gridWidth: 5,
  gridHeight: 2,
  obstacles: [],
  stations: [{ id: "s", ...d }],
  robots: [{ id: "r", ...a }],
};
const tween = (from: Cell, to: Cell): RobotMotion => ({
  kind: "tween",
  from,
  to,
  durationMs: 500,
});
const snap = (at: Cell, finishCurrent = false): RobotMotion => ({
  kind: "snap",
  at,
  finishCurrent,
});
const container = document.createElement("div");
let root: ReturnType<typeof createRoot>;
let frame: FrameRequestCallback;
const onMotionEnd = vi.fn();
let now = 0;
beforeEach(() => {
  onMotionEnd.mockClear();
  root = createRoot(container);
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((fn: FrameRequestCallback) => {
      frame = fn;
      return 1;
    }),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function draw(motion?: RobotMotion, route: Cell[] = [], runId = "run") {
  const robots: AnimationSlice[] = motion
    ? [{ id: "r", status: "busy", motion, route }]
    : [];
  act(() =>
    root.render(
      <WarehouseCanvas
        onMotionEnd={onMotionEnd}
        mode="simulation"
        map={map}
        robots={robots}
        runId={runId}
      />,
    ),
  );
}
function advance(ms: number, callback = frame) {
  now += ms;
  act(() => callback(now));
}
function shapes(kind: string) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(`[data-konva="${kind}"]`),
    (el) =>
      JSON.parse(el.dataset.props!) as {
        x?: number;
        y?: number;
        points?: number[];
        listening?: boolean;
      },
  );
}
const center = (v: number) => (v + 0.5) * CELL_SIZE_PX;
function scene(position?: Cell, ...line: Cell[]) {
  expect(shapes("Circle")).toEqual(
    position
      ? [
          expect.objectContaining({
            x: center(position.x),
            y: center(position.y),
            listening: false,
          }),
        ]
      : [],
  );
  const routes = shapes("Line").filter(
    (l) => l.x === undefined && l.y === undefined,
  );
  expect(routes).toEqual(
    line.length
      ? [
          expect.objectContaining({
            points: line.flatMap((p) => [center(p.x), center(p.y)]),
            listening: false,
          }),
        ]
      : [],
  );
}
const midAB = { x: 0.5, y: 1 };
it("hides an empty route throughout the final step", () => {
  draw(snap(a), [b]);
  scene(a, a, b);
  draw(tween(a, b));
  scene(a);
  for (const x of [0.25, 0.5, 0.75]) {
    advance(125);
    const position = { x, y: 1 };
    scene(position);
    expect(onMotionEnd).not.toHaveBeenCalled();
  }
  advance(125);
  scene(b);
  expect(onMotionEnd).toHaveBeenCalledTimes(1);
});
function start() {
  draw(snap(a), [b, c]);
  scene(a, a, b, c);
  draw(tween(a, b), [c]);
  advance(250);
  scene(midAB, midAB, b, c);
}
it("turns only after reaching the corner and ignores competing commands", () => {
  start();
  draw(tween(b, c), [d]);
  draw(tween(b, d));
  draw(tween(a, b));
  scene(midAB, midAB, b, c);
  advance(250);
  scene(b, b, c, d);
  draw(tween(c, b));
  advance(250);
  const midBC = { x: 1, y: 0.5 };
  scene(midBC, midBC, c, d);
  advance(250);
  scene(c);
  advance(500);
  scene(b);
});
it("updates the route on repeated targets without restarting", () => {
  start();
  draw(tween(a, b), [d]);
  scene(midAB, midAB, b, d);
  draw({ kind: "tween", from: b, to: b, durationMs: 0 });
  scene(midAB);
  advance(250);
  scene(b);
  draw({ kind: "tween", from: b, to: b, durationMs: 0 }, [c]);
  scene(b, b, c);
});
it("finishes only the matching active step on pause", () => {
  start();
  draw(tween(b, c));
  draw(snap(b, true), [d]);
  scene(midAB, midAB, b, c);
  advance(250);
  scene(b, b, d);
  expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
});
it.each([snap(b), snap(d), snap(d, true), tween(c, d)])(
  "cancels both steps on %o",
  (motion) => {
    start();
    draw(tween(b, c));
    const stale = frame;
    draw(motion, [a]);
    const target = motion.kind === "snap" ? motion.at : motion.to;
    scene(target, target, a);
    advance(800, stale);
    scene(target, target, a);
  },
);
it("reports arrival once when the last three steps arrive without frames", () => {
  const goal = { x: 2, y: 0 };
  draw(snap(a), [b, c, goal]);
  draw(tween(a, b), [c, goal]);
  const stale = frame;
  draw(tween(b, c), [goal]);
  expect(onMotionEnd).not.toHaveBeenCalled();
  draw(tween(c, goal));
  scene(goal);
  expect(onMotionEnd).toHaveBeenCalledTimes(1);
  advance(1500, stale);
  scene(goal);
  expect(onMotionEnd).toHaveBeenCalledTimes(1);
});
it.each(["run", "remove", "unmount"])(
  "invalidates old frames on %s",
  (reason) => {
    start();
    draw(tween(b, c));
    const stale = frame;
    if (reason === "run") draw(snap(d), [], "new");
    else if (reason === "remove") draw();
    else act(() => root.render(null));
    expect(cancelAnimationFrame).toHaveBeenCalled();
    advance(1000, stale);
    expect(onMotionEnd).not.toHaveBeenCalled();
    scene(reason === "run" ? d : undefined);
  },
);
