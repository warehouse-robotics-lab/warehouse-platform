import { expect, test } from "@jest/globals";
import { findRoute } from "../src/index.js";
import type { Cell, PathInput } from "../src/index.js";
import { ensure, cells, unchanged } from "./fixtures.js";

function input(
  from: Cell,
  goal: Cell,
  obstacles: Cell[] = [],
  width = 20,
  height = 20,
): PathInput {
  return { width, height, obstacles, from, goal };
}
const foundCases: [string, PathInput, Cell[]][] = [
  [
    "straight route",
    input({ x: 0, y: 1 }, { x: 4, y: 1 }),
    cells([1, 1], [2, 1], [3, 1], [4, 1]),
  ],
  [
    "shortest six-step detour around obstacles",
    input({ x: 0, y: 1 }, { x: 4, y: 1 }, cells([2, 1], [2, 2])),
    cells([1, 1], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1]),
  ],
  [
    "equal-length routes prefer right over down",
    input({ x: 0, y: 0 }, { x: 1, y: 1 }),
    cells([1, 0], [1, 1]),
  ],
  [
    "equal-length routes prefer down over left",
    input({ x: 1, y: 0 }, { x: 0, y: 1 }),
    cells([1, 1], [0, 1]),
  ],
  [
    "corner routes prefer left over up",
    input({ x: 19, y: 19 }, { x: 18, y: 18 }),
    cells([18, 19], [18, 18]),
  ],
  [
    "narrow passage",
    input({ x: 0, y: 1 }, { x: 2, y: 1 }, cells([1, 0], [1, 2]), 3, 3),
    cells([1, 1], [2, 1]),
  ],
  [
    "empty route when already at the goal",
    input({ x: 4, y: 1 }, { x: 4, y: 1 }),
    [],
  ],
  [
    "goal at the map boundary",
    input({ x: 18, y: 19 }, { x: 19, y: 19 }),
    cells([19, 19]),
  ],
  [
    "rectangular map with width 3 and height 2",
    input({ x: 0, y: 0 }, { x: 2, y: 1 }, [], 3, 2),
    cells([1, 0], [2, 0], [2, 1]),
  ],
  ["single-cell map", input({ x: 0, y: 0 }, { x: 0, y: 0 }, [], 1, 1), []],
  [
    "duplicate obstacles in standalone pathfinding",
    input({ x: 0, y: 0 }, { x: 2, y: 0 }, cells([1, 1], [1, 1]), 3, 3),
    cells([1, 0], [2, 0]),
  ],
];
for (const [name, data, route] of foundCases) {
  test("BFS: " + name, () => {
    const result = unchanged(data, findRoute);
    expect(result).toStrictEqual({ kind: "found", route });
    expect(result.kind).toBe("found");
    if (result.kind !== "found") throw new Error("Expected a found result");
    let previous = data.from;
    for (const cell of result.route) {
      ensure(Number.isInteger(cell.x) && Number.isInteger(cell.y));
      ensure(
        cell.x >= 0 &&
          cell.x < data.width &&
          cell.y >= 0 &&
          cell.y < data.height,
      );
      ensure(
        !data.obstacles.some(
          (obstacle) => obstacle.x === cell.x && obstacle.y === cell.y,
        ),
      );
      expect(
        Math.abs(cell.x - previous.x) + Math.abs(cell.y - previous.y),
      ).toBe(1);
      previous = cell;
    }
    expect(previous).toStrictEqual(data.goal);
    expect(result.route.length).toBe(route.length);
  });
}
for (const [name, data] of [
  [
    "diagonal movement is forbidden",
    input({ x: 0, y: 0 }, { x: 1, y: 1 }, cells([1, 0], [0, 1])),
  ],
  [
    "solid barrier",
    input({ x: 0, y: 1 }, { x: 2, y: 1 }, cells([1, 0], [1, 1], [1, 2]), 3, 3),
  ],
  [
    "surrounded goal",
    input(
      { x: 0, y: 1 },
      { x: 4, y: 1 },
      cells([3, 1], [5, 1], [4, 0], [4, 2]),
    ),
  ],
] as const) {
  test("BFS unreachable: " + name, () => {
    expect(unchanged(data, findRoute)).toStrictEqual({
      kind: "unreachable",
      from: data.from,
      goal: data.goal,
    });
  });
}
const invalidCases: [string, unknown, string, string][] = [
  [
    "identical start and goal on an obstacle",
    input({ x: 4, y: 1 }, { x: 4, y: 1 }, cells([4, 1])),
    "from",
    "BLOCKED_CELL",
  ],
  [
    "goal on an obstacle",
    input({ x: 0, y: 1 }, { x: 4, y: 1 }, cells([4, 1])),
    "goal",
    "BLOCKED_CELL",
  ],
  [
    "identical start and goal outside the map",
    input({ x: -1, y: 1 }, { x: -1, y: 1 }),
    "from.x",
    "OUT_OF_BOUNDS",
  ],
  [
    "goal outside the map",
    input({ x: 0, y: 1 }, { x: 20, y: 1 }),
    "goal.x",
    "OUT_OF_BOUNDS",
  ],
  [
    "fractional start coordinate",
    input({ x: 0.5, y: 0 }, { x: 1, y: 0 }),
    "from.x",
    "NOT_FINITE_INTEGER",
  ],
  [
    "NaN obstacle coordinate",
    input({ x: 0, y: 0 }, { x: 1, y: 0 }, [{ x: NaN, y: 1 }]),
    "obstacles[0].x",
    "NOT_FINITE_INTEGER",
  ],
  [
    "zero width",
    input({ x: 0, y: 0 }, { x: 0, y: 0 }, [], 0),
    "width",
    "INVALID_DIMENSIONS",
  ],
  [
    "fractional height",
    input({ x: 0, y: 0 }, { x: 0, y: 0 }, [], 20, 1.5),
    "height",
    "INVALID_DIMENSIONS",
  ],
  [
    "unsafe integer width",
    input({ x: 0, y: 0 }, { x: 0, y: 0 }, [], Number.MAX_SAFE_INTEGER + 1),
    "width",
    "INVALID_DIMENSIONS",
  ],
  [
    "width is a string",
    { ...input({ x: 0, y: 0 }, { x: 0, y: 0 }), width: "20" },
    "width",
    "INVALID_TYPE",
  ],
  [
    "missing obstacles",
    { width: 20, height: 20, from: { x: 0, y: 0 }, goal: { x: 0, y: 0 } },
    "obstacles",
    "REQUIRED",
  ],
  [
    "invalid dimensions precede an out-of-bounds start coordinate",
    input({ x: -1, y: 0 }, { x: 1, y: 0 }, [], 0),
    "width",
    "INVALID_DIMENSIONS",
  ],
];
for (const [name, data, field, reason] of invalidCases) {
  test("BFS invalid-input: " + name, () => {
    expect(unchanged(data, findRoute)).toStrictEqual({
      kind: "invalid-input",
      field,
      reason,
    });
  });
}
test("BFS: remains deterministic after another search and preserves input", () => {
  const data = input({ x: 0, y: 0 }, { x: 1, y: 1 });
  const first = unchanged(data, findRoute);
  findRoute(input({ x: 19, y: 19 }, { x: 18, y: 18 }));
  expect(findRoute(structuredClone(data))).toStrictEqual(first);
});

for (const behavior of ["throws", "skips elements"] as const) {
  test(`BFS: ignores overridden obstacles.entries that ${behavior}`, () => {
    const data = input({ x: 0, y: 1 }, { x: 4, y: 1 }, cells([2, 1], [2, 2]));
    const expected = findRoute(data);

    Object.defineProperty(data.obstacles, "entries", {
      value: () => {
        if (behavior === "throws") throw new Error("Unexpected entries call");

        return [][Symbol.iterator]();
      },
    });

    expect(findRoute(data)).toStrictEqual(expected);
  });
}
