/** Доменные данные ядра; транспортные конверты и таймер остаются в приложении. */
export type Cell = { x: number; y: number };
export type Station = { id: string; position: Cell; name?: string };
export type ScenarioInput = {
  warehouseId: string;
  runId: string;
  map: {
    mapId: string;
    mapVersion: number;
    width: number;
    height: number;
    obstacles: Cell[];
    stations: Station[];
    initialRobot: { id: string; position: Cell };
  };
  task: { id: string; pickupStationId: string; deliveryStationId: string };
};
export type ValidationReason =
  | "REQUIRED"
  | "INVALID_TYPE"
  | "INVALID_COUNT"
  | "INVALID_ID"
  | "INVALID_MAP_VERSION"
  | "INVALID_DIMENSIONS"
  | "NOT_FINITE_INTEGER"
  | "OUT_OF_BOUNDS"
  | "DUPLICATE_CELL"
  | "DUPLICATE_ID"
  | "OVERLAP"
  | "UNKNOWN_STATION"
  | "SAME_STATION";
export type ScenarioError = {
  code: "INVALID_SCENARIO";
  field: string;
  reason: ValidationReason;
};
export type DeliveryError = {
  code: "NO_PATH";
  phase: "pickup" | "delivery";
  from: Cell;
  goal: Cell;
  targetStationId: string;
};
export type SimulationState = {
  warehouseId: string;
  runId: string;
  map: ScenarioInput["map"];
  status: "running" | "paused";
  tick: number;
  robot: {
    id: string;
    position: Cell;
    status: "idle" | "busy" | "waiting";
    carryingTaskId: string | null;
  };
  task: ScenarioInput["task"] & {
    assignedRobotId: string | null;
    status: "queued" | "in_progress" | "completed" | "failed";
    phase:
      | "unassigned"
      | "plan_pickup"
      | "to_pickup"
      | "plan_delivery"
      | "to_delivery"
      | "done"
      | "failed";
    error: DeliveryError | null;
  };
  route: Cell[];
};
type EventContext = {
  warehouseId: string;
  runId: string;
  taskId: string;
  robotId: string;
  position: Cell;
};
export type DomainEvent = EventContext &
  (
    | {
        type: "task_assigned";
        pickupStationId: string;
        deliveryStationId: string;
      }
    | { type: "cargo_picked_up"; stationId: string }
    | { type: "task_completed"; stationId: string }
    | { type: "task_failed"; error: DeliveryError }
  );
export type StepResult = { nextState: SimulationState; events: DomainEvent[] };
export type InitialStateResult =
  { ok: true; state: SimulationState } | { ok: false; error: ScenarioError };
export type Control = { type: "pause" | "resume" };
export type PathInput = {
  width: number;
  height: number;
  obstacles: Cell[];
  from: Cell;
  goal: Cell;
};
export type PathResult =
  | { kind: "found"; route: Cell[] }
  | { kind: "unreachable"; from: Cell; goal: Cell }
  | {
      kind: "invalid-input";
      field: string;
      reason:
        | Exclude<
            ValidationReason,
            | "INVALID_COUNT"
            | "INVALID_ID"
            | "INVALID_MAP_VERSION"
            | "DUPLICATE_CELL"
            | "DUPLICATE_ID"
            | "OVERLAP"
            | "UNKNOWN_STATION"
            | "SAME_STATION"
          >
        | "BLOCKED_CELL";
    };
