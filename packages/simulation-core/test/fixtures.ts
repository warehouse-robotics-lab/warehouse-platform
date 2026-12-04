import { expect } from "@jest/globals";
import type {
  Cell,
  DeliveryError,
  DomainEvent,
  ScenarioInput,
  SimulationState,
  StepResult,
} from "../src/index.js";

export const cells = (...pairs: [number, number][]): Cell[] =>
  pairs.map(([x, y]) => ({ x, y }));

export function scenario(): ScenarioInput {
  return {
    warehouseId: "warehouse-1",
    runId: "run-1",
    map: {
      mapId: "map-1",
      mapVersion: 1,
      width: 20,
      height: 20,
      obstacles: cells([2, 1], [2, 2]),
      stations: [
        { id: "pickup-1", name: "Receiving", position: { x: 4, y: 1 } },
        { id: "delivery-1", name: "Dispatch", position: { x: 4, y: 3 } },
      ],
      initialRobot: { id: "robot-1", position: { x: 0, y: 1 } },
    },
    task: {
      id: "task-1",
      pickupStationId: "pickup-1",
      deliveryStationId: "delivery-1",
    },
  };
}

export function initial(input: ScenarioInput = scenario()): SimulationState {
  return structuredClone({
    warehouseId: input.warehouseId,
    runId: input.runId,
    map: input.map,
    status: "running",
    tick: 0,
    robot: { ...input.map.initialRobot, status: "idle", carryingTaskId: null },
    task: {
      ...input.task,
      assignedRobotId: null,
      status: "queued",
      phase: "unassigned",
      error: null,
    },
    route: [],
  });
}

const pickupRoute = cells([1, 1], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1]);
type Row = [number, number, SimulationState["task"]["phase"], Cell[]];
// Rows 1–13 of the reference sequence: oracle data, not a transition algorithm.
const rows: Row[] = [
  [0, 1, "plan_pickup", []],
  [0, 1, "to_pickup", pickupRoute],
  [1, 1, "to_pickup", cells([1, 0], [2, 0], [3, 0], [4, 0], [4, 1])],
  [1, 0, "to_pickup", cells([2, 0], [3, 0], [4, 0], [4, 1])],
  [2, 0, "to_pickup", cells([3, 0], [4, 0], [4, 1])],
  [3, 0, "to_pickup", cells([4, 0], [4, 1])],
  [4, 0, "to_pickup", cells([4, 1])],
  [4, 1, "to_pickup", []],
  [4, 1, "plan_delivery", []],
  [4, 1, "to_delivery", cells([4, 2], [4, 3])],
  [4, 2, "to_delivery", cells([4, 3])],
  [4, 3, "to_delivery", []],
  [4, 3, "done", []],
];

export function successfulStates(): SimulationState[] {
  return [
    initial(),
    ...rows.map(([x, y, phase, route], index): SimulationState => ({
      ...initial(),
      tick: index + 1,
      robot: {
        id: "robot-1",
        position: { x, y },
        status: phase === "done" ? "idle" : "busy",
        carryingTaskId: index >= 8 && index <= 11 ? "task-1" : null,
      },
      task: {
        ...scenario().task,
        assignedRobotId: "robot-1",
        status: phase === "done" ? "completed" : "in_progress",
        phase,
        error: null,
      },
      route: structuredClone(route),
    })),
  ];
}

export function stateAt(tick: number): SimulationState {
  const state = successfulStates()[tick];
  ensure(state, `No reference state for tick ${tick}`);
  return state;
}

export function event(
  type: DomainEvent["type"],
  position: Cell,
  error?: DeliveryError,
): DomainEvent {
  const common = {
    warehouseId: "warehouse-1",
    runId: "run-1",
    taskId: "task-1",
    robotId: "robot-1",
    position,
  };
  switch (type) {
    case "task_assigned":
      return {
        ...common,
        type,
        pickupStationId: "pickup-1",
        deliveryStationId: "delivery-1",
      };
    case "cargo_picked_up":
      return { ...common, type, stationId: "pickup-1" };
    case "task_completed":
      return { ...common, type, stationId: "delivery-1" };
    case "task_failed":
      ensure(error);
      return { ...common, type, error };
  }
}

export function expectedEvents(tick: number): DomainEvent[] {
  if (tick === 1) return [event("task_assigned", { x: 0, y: 1 })];
  if (tick === 9) return [event("cargo_picked_up", { x: 4, y: 1 })];
  if (tick === 13) return [event("task_completed", { x: 4, y: 3 })];
  return [];
}

export function blockedScenario(phase: "pickup" | "delivery"): ScenarioInput {
  const input = scenario();
  input.map.obstacles =
    phase === "pickup"
      ? cells([3, 1], [5, 1], [4, 0], [4, 2])
      : cells([3, 3], [5, 3], [4, 2], [4, 4]);
  return input;
}

export function failure(phase: "pickup" | "delivery"): SimulationState {
  const input = blockedScenario(phase);
  const position = phase === "pickup" ? { x: 0, y: 1 } : { x: 4, y: 1 };
  return {
    ...initial(input),
    tick: phase === "pickup" ? 2 : 8,
    robot: {
      id: "robot-1",
      position,
      status: phase === "pickup" ? "idle" : "waiting",
      carryingTaskId: phase === "pickup" ? null : "task-1",
    },
    task: {
      ...input.task,
      assignedRobotId: "robot-1",
      status: "failed",
      phase: "failed",
      error: {
        code: "NO_PATH",
        phase,
        from: structuredClone(position),
        goal: phase === "pickup" ? { x: 4, y: 1 } : { x: 4, y: 3 },
        targetStationId: phase === "pickup" ? "pickup-1" : "delivery-1",
      },
    },
    route: [],
  };
}

export function beforeFailure(phase: "pickup" | "delivery"): SimulationState {
  const state = failure(phase);
  state.tick -= 1;
  state.robot.status = "busy";
  state.task.status = "in_progress";
  state.task.phase = phase === "pickup" ? "plan_pickup" : "plan_delivery";
  state.task.error = null;
  return state;
}

export function frozen<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value as Record<string, unknown>))
      frozen(child);
    Object.freeze(value);
  }
  return value;
}

export function unchanged<T, R>(input: T, operation: (input: T) => R): R {
  const before = structuredClone(input);
  try {
    return operation(frozen(input));
  } finally {
    expect(input).toStrictEqual(before);
  }
}

export function assertStep(
  actual: StepResult,
  state: SimulationState,
  events: DomainEvent[],
): void {
  expect(actual).toStrictEqual({ nextState: state, events });
}

/** Modify test input only, including intentionally invalid types. */
export function put(
  input: ScenarioInput,
  path: string,
  value: unknown,
  remove = false,
): void {
  const parts = path.split(".");
  const key = parts.pop();
  ensure(key);
  let parent = input as unknown as Record<string, unknown>;
  for (const part of parts) parent = parent[part] as Record<string, unknown>;
  if (remove) delete parent[key];
  else parent[key] = value;
}

/** An assertion that narrows optional values and discriminated results. */
export function ensure<T>(value: T, message?: string): asserts value {
  if (!value && message) throw new Error(message);
  expect(value).toBeTruthy();
}

/** Mutation attempts do not require the API to return mutable state. */
export function assertInputIsolation(
  input: ScenarioInput,
  state: SimulationState,
  before: ScenarioInput,
): void {
  expect(input).toStrictEqual(before);
  const station = state.map.stations[0];
  ensure(station);
  const obstacle = state.map.obstacles[0];
  ensure(obstacle);
  const writes: [object, string, unknown][] = [
    [state.map.initialRobot.position, "x", 9],
    [obstacle, "x", 9],
    [obstacle, "y", 9],
    [state.map.obstacles, String(state.map.obstacles.length), { x: 9, y: 9 }],
    [station.position, "y", 9],
    [station, "name", "Changed"],
    [state.map, "mapVersion", 2],
    [state.robot.position, "y", 9],
  ];
  for (const [target, key, value] of writes) {
    // Frozen or read-only objects return false; such results are also valid.
    Reflect.set(target, key, value);
    expect(input).toStrictEqual(before);
  }
}
