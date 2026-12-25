import { expect, it, vi } from "vitest";
import { toAnimationSlice, type RunView } from "./index.js";
vi.mock("react-konva", () => import("./react-konva-mock.js"));

const a = { x: 0, y: 1 },
  b = { x: 1, y: 1 },
  c = { x: 1, y: 0 };
const robot = { id: "r", position: a, status: "busy" as const, route: [b, c] };
const prev: RunView = {
  runId: "run",
  tick: 2,
  status: "running",
  robots: [robot],
};
const next: RunView = {
  ...prev,
  tick: 3,
  robots: [{ ...robot, status: "waiting", position: b, route: [c] }],
};
const paused: RunView = { ...next, status: "paused" };

it("projects only display fields and uses the supplied duration without mutating or retaining snapshots", () => {
  const inputs = structuredClone([prev, next]);
  const result = toAnimationSlice(prev, next, 730);
  expect(result).toEqual([
    {
      id: "r",
      status: "waiting",
      route: [c],
      motion: { kind: "tween", from: a, to: b, durationMs: 730 },
    },
  ]);
  expect(toAnimationSlice(next, { ...next, robots: [] }, 730)).toEqual([]);
  expect(toAnimationSlice(prev, next, 730)).toEqual(result);
  expect([prev, next]).toEqual(inputs);
});

it.each<[string, RunView | null, RunView]>([
  ["first", null, next],
  ["reconnect paused", null, paused],
  ["changed run", { ...prev, runId: "other" }, paused],
  ["missing robot", { ...prev, robots: [] }, paused],
  ["changed id", { ...prev, robots: [{ ...robot, id: "old" }] }, paused],
  ["gap to neighbor", prev, { ...next, tick: 4 }],
  ["old tick", next, { ...next, tick: 2 }],
  ["gap without movement", next, { ...next, tick: 5 }],
  ["movement without tick", prev, { ...next, tick: 2 }],
  ["empty route", { ...prev, robots: [{ ...robot, route: [] }] }, next],
  [
    "wrong route head",
    { ...prev, robots: [{ ...robot, route: [c, b] }] },
    next,
  ],
  [
    "diagonal",
    { ...prev, robots: [{ ...robot, position: { x: 0, y: 0 } }] },
    next,
  ],
  [
    "distant",
    { ...prev, robots: [{ ...robot, position: { x: 4, y: 1 } }] },
    next,
  ],
])("snaps on %s", (_, before, after) => {
  expect(toAnimationSlice(before, after, 500)[0]?.motion).toEqual({
    kind: "snap",
    at: b,
    finishCurrent: false,
  });
});
it("prioritizes pause over movement and resumes from a paused snapshot", () => {
  expect(toAnimationSlice(prev, paused, 500)[0]?.motion).toEqual({
    kind: "snap",
    at: b,
    finishCurrent: true,
  });
  expect(
    toAnimationSlice({ ...prev, status: "paused" }, next, 500)[0]?.motion.kind,
  ).toBe("tween");
});
it.each([2, 3])("keeps a stationary robot at tick %i", (tick) => {
  expect(toAnimationSlice(prev, { ...prev, tick }, 500)[0]?.motion).toEqual({
    kind: "tween",
    from: a,
    to: a,
    durationMs: 0,
  });
});
