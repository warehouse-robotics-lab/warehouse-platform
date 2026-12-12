import type { Cell, PathInput, PathResult } from "./types.js";
import {
  InputStructureError,
  readObject,
  readNumber,
  readArray,
  readCell,
} from "./internal/input.js";

const cellKey = ({ x, y }: Cell): string => `${x},${y}`;

function readPathInput(input: unknown): PathInput {
  const source = readObject(input, "input");
  const width = readNumber(source.width, "width");
  const height = readNumber(source.height, "height");

  const obstacleInputs = readArray(source.obstacles, "obstacles");
  const obstacles: Cell[] = [];

  for (let index = 0; index < obstacleInputs.length; index++) {
    obstacles.push(readCell(obstacleInputs[index], `obstacles[${index}]`));
  }

  const from = readCell(source.from, "from");
  const goal = readCell(source.goal, "goal");

  return { width, height, obstacles, from, goal };
}

export function findRoute(input: unknown): PathResult {
  let data: PathInput;

  try {
    data = readPathInput(input);
  } catch (error) {
    if (!(error instanceof InputStructureError)) throw error;

    return { kind: "invalid-input", field: error.field, reason: error.reason };
  }

  const { width, height, obstacles, from, goal } = data;

  for (const field of ["width", "height"] as const) {
    if (!Number.isSafeInteger(data[field]) || data[field] <= 0) {
      return { kind: "invalid-input", field, reason: "INVALID_DIMENSIONS" };
    }
  }

  const positions: [Cell, string][] = [
    ...obstacles.map((cell, index): [Cell, string] => [
      cell,
      `obstacles[${index}]`,
    ]),
    [from, "from"],
    [goal, "goal"],
  ];

  for (const [position, field] of positions) {
    for (const axis of ["x", "y"] as const) {
      if (!Number.isInteger(position[axis])) {
        return {
          kind: "invalid-input",
          field: `${field}.${axis}`,
          reason: "NOT_FINITE_INTEGER",
        };
      }

      if (
        position[axis] < 0 ||
        position[axis] >= (axis === "x" ? width : height)
      ) {
        return {
          kind: "invalid-input",
          field: `${field}.${axis}`,
          reason: "OUT_OF_BOUNDS",
        };
      }
    }
  }

  const blocked = new Set(obstacles.map(cellKey));

  for (const field of ["from", "goal"] as const) {
    if (blocked.has(cellKey(data[field]))) {
      return { kind: "invalid-input", field, reason: "BLOCKED_CELL" };
    }
  }

  const queue: Cell[] = [from];
  const previous = new Map<string, Cell | null>([[cellKey(from), null]]);

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;

    if (current.x === goal.x && current.y === goal.y) {
      const route: Cell[] = [];
      let cell = current;
      let parent = previous.get(cellKey(cell));

      while (parent) {
        route.push(cell);
        cell = parent;
        parent = previous.get(cellKey(cell));
      }

      return { kind: "found", route: route.reverse() };
    }

    // This order also decides between routes of equal length.
    const neighbors = [
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y - 1 },
    ];

    for (const neighbor of neighbors) {
      const key = cellKey(neighbor);

      if (
        neighbor.x < 0 ||
        neighbor.x >= width ||
        neighbor.y < 0 ||
        neighbor.y >= height ||
        blocked.has(key) ||
        previous.has(key)
      )
        continue;

      previous.set(key, current);
      queue.push(neighbor);
    }
  }

  return { kind: "unreachable", from, goal };
}
