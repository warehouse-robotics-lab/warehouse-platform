import { expect, test } from "@jest/globals";
import { createInitialState } from "../src/index.js";
import type { ScenarioInput, ValidationReason } from "../src/index.js";
import {
  ensure,
  assertInputIsolation,
  blockedScenario,
  cells,
  initial,
  put,
  scenario,
  unchanged,
} from "./fixtures.js";

test("initialization: returns the exact reference state without assignment or events", () => {
  const input = scenario();
  expect(unchanged(input, createInitialState)).toStrictEqual({
    ok: true,
    state: initial(),
  });
});

type InvalidCase = [
  string,
  string,
  unknown,
  ValidationReason,
  (string | undefined)?,
  boolean?,
];
const cases: InvalidCase[] = [
  ["missing map", "map", undefined, "REQUIRED", undefined, true],
  [
    "missing obstacles",
    "map.obstacles",
    undefined,
    "REQUIRED",
    undefined,
    true,
  ],
  ["missing task", "task", undefined, "REQUIRED", undefined, true],
  ["missing robot", "map.initialRobot", undefined, "REQUIRED", undefined, true],
  [
    "missing coordinate",
    "map.obstacles.0.y",
    undefined,
    "REQUIRED",
    "map.obstacles[0].y",
    true,
  ],
  ["width is a string", "map.width", "20", "INVALID_TYPE"],
  ["map null", "map", null, "INVALID_TYPE"],
  ["obstacles is not an array", "map.obstacles", {}, "INVALID_TYPE"],
  ["initialRobot is an array", "map.initialRobot", [], "INVALID_TYPE"],
  ["task is an array", "task", [], "INVALID_TYPE"],
  [
    "name is a number",
    "map.stations.0.name",
    42,
    "INVALID_TYPE",
    "map.stations[0].name",
  ],
  [
    "name null",
    "map.stations.0.name",
    null,
    "INVALID_TYPE",
    "map.stations[0].name",
  ],
  [
    "one station",
    "map.stations",
    [scenario().map.stations[0]],
    "INVALID_COUNT",
  ],
  [
    "three stations",
    "map.stations",
    [...scenario().map.stations, { id: "extra", position: { x: 9, y: 9 } }],
    "INVALID_COUNT",
  ],
  ["invalid width", "map.width", 19, "INVALID_DIMENSIONS"],
  ["invalid height", "map.height", 21, "INVALID_DIMENSIONS"],
  ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity].map(
    (value): InvalidCase => [
      "mapVersion " + String(value),
      "map.mapVersion",
      value,
      "INVALID_MAP_VERSION",
    ],
  ),
  ...["", " robot", "robot ", "   "].map((value): InvalidCase => [
    "ID " + JSON.stringify(value),
    "map.initialRobot.id",
    value,
    "INVALID_ID",
  ]),
  ...[
    "warehouseId",
    "runId",
    "map.mapId",
    "map.stations.0.id",
    "task.id",
    "task.pickupStationId",
    "task.deliveryStationId",
  ].map((path): InvalidCase => [
    "empty " + path,
    path,
    "",
    "INVALID_ID",
    path.replace(".0.", "[0]."),
  ]),
  ...[2.5, NaN, Infinity, -Infinity].map((value): InvalidCase => [
    "non-finite or fractional coordinate " + String(value),
    "map.obstacles.0.x",
    value,
    "NOT_FINITE_INTEGER",
    "map.obstacles[0].x",
  ]),
  [
    "coordinate is a string",
    "map.obstacles.0.x",
    "2",
    "INVALID_TYPE",
    "map.obstacles[0].x",
  ],
  ...[-1, 20].map((value): InvalidCase => [
    "robot outside the map " + value,
    "map.initialRobot.position.x",
    value,
    "OUT_OF_BOUNDS",
  ]),
  [
    "station outside the map",
    "map.stations.1.position.y",
    20,
    "OUT_OF_BOUNDS",
    "map.stations[1].position.y",
  ],
  [
    "duplicate obstacle",
    "map.obstacles",
    cells([2, 1], [2, 2], [2, 1]),
    "DUPLICATE_CELL",
    "map.obstacles[2]",
  ],
  [
    "duplicate station identifier",
    "map.stations.1.id",
    "pickup-1",
    "DUPLICATE_ID",
    "map.stations[1].id",
  ],
  [
    "station on an obstacle",
    "map.stations.0.position",
    { x: 2, y: 1 },
    "OVERLAP",
    "map.stations[0].position",
  ],
  [
    "overlapping stations",
    "map.stations.1.position",
    { x: 4, y: 1 },
    "OVERLAP",
    "map.stations[1].position",
  ],
  ...cells([2, 1], [4, 1], [4, 3]).map((cell): InvalidCase => [
    "robot overlap " + JSON.stringify(cell),
    "map.initialRobot.position",
    cell,
    "OVERLAP",
  ]),
  [
    "unknown pickup station",
    "task.pickupStationId",
    "missing",
    "UNKNOWN_STATION",
  ],
  [
    "unknown delivery station",
    "task.deliveryStationId",
    "missing",
    "UNKNOWN_STATION",
  ],
  [
    "identical station references",
    "task.deliveryStationId",
    "pickup-1",
    "SAME_STATION",
  ],
];

for (const [name, path, value, reason, field, remove] of cases) {
  test("validation: " + name, () => {
    const input = scenario();
    put(input, path, value, remove);
    expect(unchanged(input, createInitialState)).toStrictEqual({
      ok: false,
      error: { code: "INVALID_SCENARIO", field: field ?? path, reason },
    });
  });
}

for (const input of [undefined, null, [], 20]) {
  test("validation: root input " + JSON.stringify(input), () => {
    expect(createInitialState(input)).toStrictEqual({
      ok: false,
      error: {
        code: "INVALID_SCENARIO",
        field: "input",
        reason: input === undefined ? "REQUIRED" : "INVALID_TYPE",
      },
    });
  });
}

const validCases: [string, (input: ScenarioInput) => void][] = [
  [
    "empty obstacles and optional station name",
    (input) => {
      input.map.obstacles = [];
      delete input.map.stations[0]!.name;
    },
  ],
  [
    "boundary cell (0,0)",
    (input) => {
      input.map.initialRobot.position = { x: 0, y: 0 };
    },
  ],
  [
    "boundary cell (19,19)",
    (input) => {
      input.map.initialRobot.position = { x: 19, y: 19 };
    },
  ],
  [
    "identifiers may overlap across entity types",
    (input) => {
      input.warehouseId =
        input.runId =
        input.map.mapId =
        input.map.initialRobot.id =
        input.task.id =
          "same";
    },
  ],
  [
    "robot and station identifiers may match at different positions",
    (input) => {
      input.map.initialRobot.id = input.task.pickupStationId;
    },
  ],
  [
    "identifiers do not have to be UUIDs",
    (input) => {
      input.map.initialRobot.id = "R";
    },
  ],
  [
    "station names do not determine their roles",
    (input) => {
      input.map.stations[0]!.name = "Destination";
      input.map.stations[1]!.name = "Pickup";
    },
  ],
  [
    "identifiers are case-sensitive",
    (input) => {
      input.map.stations[1]!.id = "PICKUP-1";
      input.task.deliveryStationId = "PICKUP-1";
    },
  ],
];

for (const [name, edit] of validCases) {
  test("valid input: " + name, () => {
    const input = scenario();
    edit(input);
    expect(unchanged(input, createInitialState)).toStrictEqual({
      ok: true,
      state: initial(input),
    });
  });
}

for (const phase of ["pickup", "delivery"] as const) {
  test("unreachable " + phase + " is not checked during initialization", () => {
    const input = blockedScenario(phase);
    expect(createInitialState(input)).toStrictEqual({
      ok: true,
      state: initial(input),
    });
  });
}

test("Q1: INVALID_TYPE in the second obstacle precedes OUT_OF_BOUNDS in the first", () => {
  const input = scenario();
  put(input, "map.obstacles.0.x", 20);
  put(input, "map.obstacles.1.x", "2");
  expect(createInitialState(input)).toStrictEqual({
    ok: false,
    error: {
      code: "INVALID_SCENARIO",
      field: "map.obstacles[1].x",
      reason: "INVALID_TYPE",
    },
  });
});

test("Q1: x precedes y within a validation group, while group priority takes precedence", () => {
  const input = scenario();
  put(input, "map.obstacles.0.x", 20);
  put(input, "map.obstacles.0.y", "2");
  expect(createInitialState(input)).toStrictEqual({
    ok: false,
    error: {
      code: "INVALID_SCENARIO",
      field: "map.obstacles[0].y",
      reason: "INVALID_TYPE",
    },
  });
});

test("Q1: coordinate validation prefers lower indices and x before y within the group", () => {
  const input = scenario();
  input.map.obstacles = cells([20, 20], [-1, 0]);
  expect(createInitialState(input)).toStrictEqual({
    ok: false,
    error: {
      code: "INVALID_SCENARIO",
      field: "map.obstacles[0].x",
      reason: "OUT_OF_BOUNDS",
    },
  });
});

test("Q1: a missing task precedes invalid dimensions and coordinates", () => {
  const input = scenario();
  put(input, "task", undefined, true);
  input.map.width = 19;
  input.map.initialRobot.position.x = -1;
  input.map.obstacles.push({ x: 2, y: 1 });
  expect(createInitialState(input)).toStrictEqual({
    ok: false,
    error: { code: "INVALID_SCENARIO", field: "task", reason: "REQUIRED" },
  });
});

test("compares identifiers case-sensitively without normalizing station references", () => {
  const input = scenario();
  input.task.pickupStationId = "PICKUP-1";
  expect(createInitialState(input)).toStrictEqual({
    ok: false,
    error: {
      code: "INVALID_SCENARIO",
      field: "task.pickupStationId",
      reason: "UNKNOWN_STATION",
    },
  });
});

test("initialization remains deterministic and independent of other runs", () => {
  const input = scenario();
  const first = createInitialState(input);
  const other = scenario();
  other.runId = "run-other";
  createInitialState(other);
  expect(createInitialState(input)).toStrictEqual(first);
});

test("attempts to modify the returned state preserve the original input", () => {
  const input = scenario();
  const before = structuredClone(input);
  const result = createInitialState(input);
  expect(input).toStrictEqual(before);
  ensure(result.ok);
  assertInputIsolation(input, result.state, before);
});

const priorityCases: [
  string,
  (input: ScenarioInput) => void,
  string,
  ValidationReason,
][] = [
  [
    "dimensions precede coordinates",
    (input) => {
      input.map.width = 19;
      input.map.initialRobot.position.x = -1;
    },
    "map.width",
    "INVALID_DIMENSIONS",
  ],
  [
    "coordinates precede duplicates",
    (input) => {
      input.map.obstacles[0]!.x = 20;
      input.map.obstacles.push({ x: 2, y: 2 });
    },
    "map.obstacles[0].x",
    "OUT_OF_BOUNDS",
  ],
  [
    "duplicate cells precede duplicate identifiers",
    (input) => {
      input.map.obstacles.push({ x: 2, y: 1 });
      input.map.stations[1]!.id = "pickup-1";
    },
    "map.obstacles[2]",
    "DUPLICATE_CELL",
  ],
  [
    "duplicate identifiers precede overlaps and identical station references",
    (input) => {
      input.map.stations[1]!.id = "pickup-1";
      input.map.stations[1]!.position = { x: 4, y: 1 };
      input.task.deliveryStationId = "pickup-1";
    },
    "map.stations[1].id",
    "DUPLICATE_ID",
  ],
  [
    "overlaps precede station references",
    (input) => {
      input.map.initialRobot.position = { x: 4, y: 1 };
      input.task.pickupStationId = "missing";
    },
    "map.initialRobot.position",
    "OVERLAP",
  ],
  [
    "pickup station references precede delivery station references",
    (input) => {
      input.task.pickupStationId = "missing-a";
      input.task.deliveryStationId = "missing-b";
    },
    "task.pickupStationId",
    "UNKNOWN_STATION",
  ],
];
for (const [name, edit, field, reason] of priorityCases) {
  test("Q1: " + name, () => {
    const input = scenario();
    edit(input);
    expect(createInitialState(input)).toStrictEqual({
      ok: false,
      error: { code: "INVALID_SCENARIO", field, reason },
    });
  });
}

for (const field of ["obstacles", "stations"] as const) {
  for (const behavior of ["throws", "skips elements"] as const) {
    test(`initialization: ignores overridden ${field}.entries that ${behavior}`, () => {
      const input = scenario();
      const expected = createInitialState(scenario());

      Object.defineProperty(input.map[field], "entries", {
        value: () => {
          if (behavior === "throws") throw new Error("Unexpected entries call");

          return [][Symbol.iterator]();
        },
      });

      expect(createInitialState(input)).toStrictEqual(expected);
    });
  }
}
