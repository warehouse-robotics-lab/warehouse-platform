import { expect, jest, test } from "@jest/globals";
import { resolveMovementConflicts } from "../src/internal/movement-conflicts.js";
import type {
  MovementDecision,
  MovementResult,
  MovementSnapshot,
} from "../src/internal/movement-conflicts.js";
import type { Cell } from "../src/types.js";
import { unchanged } from "./fixtures.js";

type Robot = MovementSnapshot["robots"][number];
type Rejection = Extract<MovementDecision, { kind: "rejected" }>["reason"];
type SnapshotError = Extract<MovementResult, { ok: false }>;

const cell = (x: number, y = 0): Cell => ({ x, y });
const map = {
  width: 3,
  height: 2,
  obstacles: [],
  robots: [],
} satisfies MovementSnapshot;

function move(id: string, position: Cell, target: Cell) {
  return { id, position, target };
}

function decision(
  robot: ReturnType<typeof move>,
  reason?: Rejection,
): MovementDecision {
  const { id: robotId, position: from, target: to } = robot;
  return reason
    ? { robotId, from, to, kind: "rejected", reason }
    : { robotId, from, to, kind: "allowed" };
}

function resolve(snapshot: MovementSnapshot) {
  return unchanged(snapshot, resolveMovementConflicts);
}

// Compare the full result in the specified order. Never sort the actual decisions.
function checkMoves(
  robots: readonly Robot[],
  expected: MovementDecision[],
  layout: Omit<MovementSnapshot, "robots"> = map,
) {
  for (const order of [robots, [...robots].reverse()]) {
    const result = resolve({ ...layout, robots: order });
    expect(result).toStrictEqual({ ok: true, decisions: expected });
    if (!result.ok) throw new Error("Expected a valid snapshot");

    const positions = order.map(({ id, position }) => {
      const action = result.decisions.find((item) => item.robotId === id);
      return action?.kind === "allowed" ? action.to : position;
    });
    expect(new Set(positions.map(({ x, y }) => `${x},${y}`)).size).toBe(
      order.length,
    );
  }
}

test("resolves a conflict without clocks, randomness, timers or fetch", () => {
  const forbidden = (): never => {
    throw new Error("Unexpected external dependency");
  };
  const winner = move("B", cell(2), cell(1));
  const other = move("a", cell(0), cell(1));
  jest.spyOn(Date, "now").mockImplementation(forbidden);
  jest.spyOn(Math, "random").mockImplementation(forbidden);
  jest.spyOn(globalThis, "fetch").mockImplementation(forbidden);
  jest.spyOn(globalThis, "setTimeout").mockImplementation(forbidden);
  jest.spyOn(globalThis, "setInterval").mockImplementation(forbidden);
  try {
    expect(resolve({ ...map, robots: [other, winner] })).toStrictEqual({
      ok: true,
      decisions: [decision(winner), decision(other, "TARGET_CONTESTED")],
    });
  } finally {
    jest.restoreAllMocks();
  }
});

test("empty snapshot has no decisions", () => {
  expect(resolve(map)).toStrictEqual({ ok: true, decisions: [] });
});

test("independent moves are both allowed", () => {
  const a = move("A", cell(0), cell(1));
  const b = move("B", cell(0, 1), cell(1, 1));
  checkMoves([a, b], [decision(a), decision(b)]);
});

test("moves down to the last row of a 3x3 map", () => {
  const a = move("A", cell(1, 1), cell(1, 2));
  checkMoves([a], [decision(a)], {
    width: 3,
    height: 3,
    obstacles: [cell(2, 1)],
  });
});

test("IDs retain case and internal spaces", () => {
  const upper = move("A B", cell(0), cell(1));
  const lower = move("a B", cell(2), cell(1));
  checkMoves(
    [upper, lower],
    [decision(upper), decision(lower, "TARGET_CONTESTED")],
  );
});

test.each([
  ["robot-10", "robot-2"],
  ["B", "a"],
  ["\u{10000}", "\uE000"], // UTF-16 code units and Unicode code points order this pair differently.
])("UTF-16: %s wins over %s in either input order", (first, second) => {
  const winner = move(first, cell(2), cell(1));
  const other = move(second, cell(0), cell(1));
  checkMoves(
    [winner, other],
    [decision(winner), decision(other, "TARGET_CONTESTED")],
  );
});

test("absent target and explicit undefined both occupy the cell without a decision", () => {
  const a = move("A", cell(0), cell(1));
  const b = { id: "B", position: cell(1) };
  const absent = { ...map, robots: [a, b] } satisfies MovementSnapshot;
  const explicit = {
    ...map,
    robots: [a, { ...b, target: undefined }],
  } satisfies MovementSnapshot;
  const result = resolve(absent);
  expect(result).toStrictEqual({
    ok: true,
    decisions: [decision(a, "CELL_OCCUPIED")],
  });
  expect(resolve(explicit)).toStrictEqual(result);
});

test("occupancy precedes contention in all six input orders", () => {
  const a = move("A", cell(0), cell(1));
  const b = { id: "B", position: cell(1) };
  const c = move("C", cell(2), cell(1));
  for (const robots of [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ]) {
    checkMoves(robots, [
      decision(a, "CELL_OCCUPIED"),
      decision(c, "CELL_OCCUPIED"),
    ]);
  }
});

test("only one of three contenders can enter a free cell", () => {
  const a = move("A", cell(1, 1), cell(1));
  const b = move("B", cell(0), cell(1));
  const c = move("C", cell(2), cell(1));
  checkMoves(
    [b, a, c],
    [
      decision(a),
      decision(b, "TARGET_CONTESTED"),
      decision(c, "TARGET_CONTESTED"),
    ],
  );
});

test("a head-on swap rejects both moves", () => {
  const a = move("A", cell(0), cell(1));
  const b = move("B", cell(1), cell(0));
  checkMoves(
    [a, b],
    [decision(a, "CELL_OCCUPIED"), decision(b, "CELL_OCCUPIED")],
  );
});

test("a vacated cell becomes available only on the next snapshot", () => {
  const a = move("A", cell(0), cell(1));
  const b = move("B", cell(1), cell(2));
  checkMoves([a, b], [decision(a, "CELL_OCCUPIED"), decision(b)]);
  checkMoves([a, { id: "B", position: cell(2) }], [decision(a)]);
});

test("an invalid target does not release its owner's cell", () => {
  const a = move("A", cell(0), cell(1));
  const b = move("B", cell(1), cell(3));
  checkMoves(
    [a, b],
    [decision(a, "CELL_OCCUPIED"), decision(b, "TARGET_OUT_OF_BOUNDS")],
  );
});

test("invalid higher priority contender cannot block a valid move", () => {
  const a = move("A", cell(0), cell(2));
  const b = move("B", cell(1), cell(2));
  checkMoves([a, b], [decision(a, "TARGET_NOT_ADJACENT"), decision(b)]);
});

test("targeting the current cell rejects only that intention", () => {
  const a = move("A", cell(0), cell(0));
  const b = move("B", cell(0, 1), cell(1, 1));
  checkMoves([a, b], [decision(a, "TARGET_NOT_ADJACENT"), decision(b)]);
});

test.each<[Cell, Rejection]>([
  [cell(1.5, 1), "INVALID_TARGET_COORDINATES"],
  [cell(NaN), "INVALID_TARGET_COORDINATES"],
  [cell(Infinity), "INVALID_TARGET_COORDINATES"],
  [cell(Number.MAX_SAFE_INTEGER + 1), "INVALID_TARGET_COORDINATES"],
  [cell(-1, 1), "TARGET_OUT_OF_BOUNDS"],
  [cell(1, 3), "TARGET_OUT_OF_BOUNDS"],
  [cell(1, 1), "TARGET_NOT_ADJACENT"],
  [cell(2, 2), "TARGET_NOT_ADJACENT"],
  [cell(0, 0), "TARGET_NOT_ADJACENT"],
  [cell(2, 1), "TARGET_BLOCKED"],
])("target %p: %s", (target, reason) => {
  const a = move("A", cell(1, 1), target);
  checkMoves([a], [decision(a, reason)], {
    width: 3,
    height: 3,
    obstacles: [cell(2, 1), cell(0, 0)],
  });
});

test("the third row is outside a 3x2 map", () => {
  const a = move("A", cell(1, 1), cell(1, 2));
  checkMoves([a], [decision(a, "TARGET_OUT_OF_BOUNDS")]);
});

test("repeated calls preserve both inputs and return independent coordinates", () => {
  const a = move("A", cell(0), cell(1));
  const b = move("B", cell(2), cell(1));
  const input = { ...map, robots: [b, a], obstacles: [cell(0, 1), cell(2, 1)] };
  const before = structuredClone(input);
  const expected = {
    ok: true,
    decisions: [decision(a), decision(b, "TARGET_CONTESTED")],
  } satisfies MovementResult;
  const first = resolve(input);
  expect(first).toStrictEqual(expected);

  const other = move("B", cell(1), cell(2));
  expect(resolve({ ...map, robots: [other] })).toStrictEqual({
    ok: true,
    decisions: [decision(other)],
  });
  expect(first).toStrictEqual(expected);
  const repeated = resolve({
    ...input,
    robots: [a, b],
    obstacles: [...input.obstacles].reverse(),
  });
  expect(repeated).toStrictEqual(expected);
  expect(first).toStrictEqual(expected);
  if (!first.ok) throw new Error("Expected a valid snapshot");
  for (const { from, to } of first.decisions) {
    for (const point of [from, to]) {
      for (const original of [a.position, a.target, b.position, b.target]) {
        expect(point).not.toBe(original);
      }
      Reflect.set(point, "x", 99);
    }
  }
  expect(input).toStrictEqual(before);
});

const a = { id: "A", position: cell(0) };
const b = { id: "B", position: cell(1) };
const duplicateIds = [a, { ...b, id: "A" }];
const duplicateCells = [cell(1), cell(1)];
const unsafe = Number.MAX_SAFE_INTEGER + 1;

test.each([" B", "B "])("invalid ID %p prevents contention", (id) => {
  const left = move("A", cell(0), cell(1));
  const right = move(id, cell(2), cell(1));
  for (const robots of [
    [left, right],
    [right, left],
  ]) {
    expect(resolve({ ...map, robots })).toStrictEqual({
      ok: false,
      field: "robots.id",
      reason: "INVALID_ID",
    });
  }
});

// Each row names the expected error explicitly, including competing violations.
test.each<
  [
    string,
    Partial<MovementSnapshot>,
    SnapshotError["field"],
    SnapshotError["reason"],
  ]
>([
  [
    "width before height and obstacles",
    { width: 0, height: 0, obstacles: duplicateCells },
    "width",
    "INVALID_DIMENSIONS",
  ],
  [
    "height before obstacles",
    { height: 0, obstacles: duplicateCells },
    "height",
    "INVALID_DIMENSIONS",
  ],
  [
    "duplicate cell alone",
    { obstacles: duplicateCells },
    "obstacles",
    "DUPLICATE_CELL",
  ],
  [
    "duplicate IDs alone",
    { robots: duplicateIds },
    "robots.id",
    "DUPLICATE_ID",
  ],
  ["negative height", { height: -1 }, "height", "INVALID_DIMENSIONS"],
  ["fractional width", { width: 1.5 }, "width", "INVALID_DIMENSIONS"],
  ["unsafe height", { height: unsafe }, "height", "INVALID_DIMENSIONS"],
  [
    "fractional obstacle before bounds",
    { height: 3, obstacles: [cell(5), cell(1.5)] },
    "obstacles",
    "NOT_FINITE_INTEGER",
  ],
  [
    "nonfinite obstacle",
    { obstacles: [cell(1, Infinity)] },
    "obstacles",
    "NOT_FINITE_INTEGER",
  ],
  [
    "bounds before duplicate obstacle",
    { obstacles: [...duplicateCells, cell(3)] },
    "obstacles",
    "OUT_OF_BOUNDS",
  ],
  [
    "unsafe obstacle",
    { obstacles: [cell(unsafe)] },
    "obstacles",
    "OUT_OF_BOUNDS",
  ],
  [
    "duplicate obstacle before duplicate IDs",
    { obstacles: duplicateCells, robots: duplicateIds },
    "obstacles",
    "DUPLICATE_CELL",
  ],
  ["empty ID", { robots: [{ ...a, id: "" }] }, "robots.id", "INVALID_ID"],
  [
    "leading space",
    { robots: [a, { ...b, id: " B" }] },
    "robots.id",
    "INVALID_ID",
  ],
  [
    "trailing space",
    { robots: [a, { ...b, id: "B " }] },
    "robots.id",
    "INVALID_ID",
  ],
  [
    "invalid ID before duplicate IDs",
    { robots: [...duplicateIds, { id: " ", position: cell(2) }] },
    "robots.id",
    "INVALID_ID",
  ],
  [
    "duplicate IDs before overlap",
    { robots: [a, { ...a }] },
    "robots.id",
    "DUPLICATE_ID",
  ],
  [
    "fractional position before bounds",
    {
      robots: [
        { ...a, position: cell(-1) },
        { ...b, position: cell(0, 0.5) },
      ],
    },
    "robots.position",
    "NOT_FINITE_INTEGER",
  ],
  [
    "nonfinite position",
    { robots: [{ ...b, position: cell(NaN) }] },
    "robots.position",
    "NOT_FINITE_INTEGER",
  ],
  [
    "unsafe position",
    { robots: [{ ...a, position: cell(unsafe) }] },
    "robots.position",
    "OUT_OF_BOUNDS",
  ],
  [
    "bounds before overlap",
    { obstacles: [cell(0)], robots: [a, { ...b, position: cell(0, 2) }] },
    "robots.position",
    "OUT_OF_BOUNDS",
  ],
  [
    "same position",
    { robots: [a, { ...b, position: cell(0) }] },
    "robots.position",
    "OVERLAP",
  ],
  [
    "robot on obstacle",
    { obstacles: [cell(1)], robots: [b] },
    "robots.position",
    "OVERLAP",
  ],
])("snapshot: %s", (_name, invalid, field, reason) => {
  const snapshot = { ...map, ...invalid };
  const reversed = {
    ...snapshot,
    robots: [...snapshot.robots].reverse(),
    obstacles: [...snapshot.obstacles].reverse(),
  };
  for (const input of [snapshot, reversed]) {
    expect(resolve(input)).toStrictEqual({ ok: false, field, reason });
  }
});
