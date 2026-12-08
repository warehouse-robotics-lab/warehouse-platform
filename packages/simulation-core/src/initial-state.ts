import {
  InputStructureError,
  readObject,
  readString,
  readNumber,
  readArray,
  readCell,
} from "./internal/input.js";
import type {
  Cell,
  InitialStateResult,
  ScenarioInput,
  Station,
  ValidationReason,
} from "./types.js";

class InvalidScenario extends Error {
  constructor(
    readonly field: string,
    readonly reason: ValidationReason,
  ) {
    super(`${field}: ${reason}`);
  }
}

// Finish structural checks for the entire input before checking any values.
// Copy domain fields here so the returned state cannot mutate the caller's data.
function readScenario(input: unknown): ScenarioInput {
  const source = readObject(input, "input");
  const warehouseId = readString(source.warehouseId, "warehouseId");
  const runId = readString(source.runId, "runId");

  const map = readObject(source.map, "map");
  const mapId = readString(map.mapId, "map.mapId");
  const mapVersion = readNumber(map.mapVersion, "map.mapVersion");
  const width = readNumber(map.width, "map.width");
  const height = readNumber(map.height, "map.height");

  const obstacleInputs = readArray(map.obstacles, "map.obstacles");
  const obstacles: Cell[] = [];

  for (let index = 0; index < obstacleInputs.length; index++) {
    obstacles.push(readCell(obstacleInputs[index], `map.obstacles[${index}]`));
  }

  const stationInputs = readArray(map.stations, "map.stations");

  if (stationInputs.length !== 2) {
    throw new InvalidScenario("map.stations", "INVALID_COUNT");
  }

  const stations: Station[] = [];

  for (let index = 0; index < stationInputs.length; index++) {
    const field = `map.stations[${index}]`;
    const sourceStation = readObject(stationInputs[index], field);

    const station: Station = {
      id: readString(sourceStation.id, `${field}.id`),
      position: readCell(sourceStation.position, `${field}.position`),
    };

    if ("name" in sourceStation) {
      if (typeof sourceStation.name !== "string") {
        throw new InvalidScenario(`${field}.name`, "INVALID_TYPE");
      }

      station.name = sourceStation.name;
    }

    stations.push(station);
  }

  const robot = readObject(map.initialRobot, "map.initialRobot");
  const initialRobot = {
    id: readString(robot.id, "map.initialRobot.id"),
    position: readCell(robot.position, "map.initialRobot.position"),
  };

  const task = readObject(source.task, "task");

  return {
    warehouseId,
    runId,
    map: {
      mapId,
      mapVersion,
      width,
      height,
      obstacles,
      stations,
      initialRobot,
    },
    task: {
      id: readString(task.id, "task.id"),
      pickupStationId: readString(task.pickupStationId, "task.pickupStationId"),
      deliveryStationId: readString(
        task.deliveryStationId,
        "task.deliveryStationId",
      ),
    },
  };
}

function validateValues({
  warehouseId,
  runId,
  map,
  task,
}: ScenarioInput): void {
  const identifiers: [string, string][] = [
    [warehouseId, "warehouseId"],
    [runId, "runId"],
    [map.mapId, "map.mapId"],
    ...map.stations.map((station, index): [string, string] => [
      station.id,
      `map.stations[${index}].id`,
    ]),
    [map.initialRobot.id, "map.initialRobot.id"],
    [task.id, "task.id"],
    [task.pickupStationId, "task.pickupStationId"],
    [task.deliveryStationId, "task.deliveryStationId"],
  ];

  for (const [value, field] of identifiers) {
    if (value.length === 0 || value.trim() !== value) {
      throw new InvalidScenario(field, "INVALID_ID");
    }
  }

  if (!Number.isSafeInteger(map.mapVersion) || map.mapVersion <= 0) {
    throw new InvalidScenario("map.mapVersion", "INVALID_MAP_VERSION");
  }

  for (const dimension of ["width", "height"] as const) {
    if (map[dimension] !== 20) {
      throw new InvalidScenario(`map.${dimension}`, "INVALID_DIMENSIONS");
    }
  }
}

function validateCoordinates(map: ScenarioInput["map"]): void {
  const positions: [Cell, string][] = [
    ...map.obstacles.map((position, index): [Cell, string] => [
      position,
      `map.obstacles[${index}]`,
    ]),
    ...map.stations.map((station, index): [Cell, string] => [
      station.position,
      `map.stations[${index}].position`,
    ]),
    [map.initialRobot.position, "map.initialRobot.position"],
  ];

  for (const [position, field] of positions) {
    for (const axis of ["x", "y"] as const) {
      const value = position[axis];

      if (!Number.isInteger(value)) {
        throw new InvalidScenario(`${field}.${axis}`, "NOT_FINITE_INTEGER");
      }

      if (value < 0 || value >= 20) {
        throw new InvalidScenario(`${field}.${axis}`, "OUT_OF_BOUNDS");
      }
    }
  }
}

const cellKey = ({ x, y }: Cell): string => `${x},${y}`;

function validatePlacementAndReferences({ map, task }: ScenarioInput): void {
  const obstacles = new Set<string>();

  for (const [index, position] of map.obstacles.entries()) {
    const key = cellKey(position);

    if (obstacles.has(key)) {
      throw new InvalidScenario(`map.obstacles[${index}]`, "DUPLICATE_CELL");
    }

    obstacles.add(key);
  }

  const stationIds = new Set<string>();

  for (const [index, station] of map.stations.entries()) {
    if (stationIds.has(station.id)) {
      throw new InvalidScenario(`map.stations[${index}].id`, "DUPLICATE_ID");
    }

    stationIds.add(station.id);
  }

  // Check all station/obstacle intersections before station/station intersections.
  for (const [index, station] of map.stations.entries()) {
    if (obstacles.has(cellKey(station.position))) {
      throw new InvalidScenario(`map.stations[${index}].position`, "OVERLAP");
    }
  }

  const stationCells = new Set<string>();

  for (const [index, station] of map.stations.entries()) {
    const key = cellKey(station.position);

    if (stationCells.has(key)) {
      throw new InvalidScenario(`map.stations[${index}].position`, "OVERLAP");
    }

    stationCells.add(key);
  }

  const robotCell = cellKey(map.initialRobot.position);

  if (obstacles.has(robotCell) || stationCells.has(robotCell)) {
    throw new InvalidScenario("map.initialRobot.position", "OVERLAP");
  }

  for (const reference of ["pickupStationId", "deliveryStationId"] as const) {
    if (!stationIds.has(task[reference])) {
      throw new InvalidScenario(`task.${reference}`, "UNKNOWN_STATION");
    }
  }

  if (task.pickupStationId === task.deliveryStationId) {
    throw new InvalidScenario("task.deliveryStationId", "SAME_STATION");
  }
}

export function createInitialState(input: unknown): InitialStateResult {
  try {
    const scenario = readScenario(input);

    validateValues(scenario);
    validateCoordinates(scenario.map);
    validatePlacementAndReferences(scenario);

    return {
      ok: true,
      state: {
        warehouseId: scenario.warehouseId,
        runId: scenario.runId,
        map: scenario.map,
        status: "running",
        tick: 0,
        robot: {
          id: scenario.map.initialRobot.id,
          position: { ...scenario.map.initialRobot.position },
          status: "idle",
          carryingTaskId: null,
        },
        task: {
          ...scenario.task,
          assignedRobotId: null,
          status: "queued",
          phase: "unassigned",
          error: null,
        },
        route: [],
      },
    };
  } catch (error) {
    if (
      !(error instanceof InvalidScenario) &&
      !(error instanceof InputStructureError)
    )
      throw error;

    return {
      ok: false,
      error: {
        code: "INVALID_SCENARIO",
        field: error.field,
        reason: error.reason,
      },
    };
  }
}
