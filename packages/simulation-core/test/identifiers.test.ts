import { expect, test } from "@jest/globals";
import { createInitialState, step } from "../src/index.js";
import {
  assertStep,
  blockedScenario,
  cells,
  ensure,
  event,
  expectedEvents,
  failure,
  initial,
  scenario,
  stateAt,
  unchanged,
} from "./fixtures.js";

const ids: Record<string, string> = {
  "warehouse-1": "warehouse-other",
  "run-1": "run-other",
  "map-1": "map-other",
  "robot-1": "robot-other",
  "task-1": "task-other",
  "pickup-1": "station-source-other",
  "delivery-1": "station-destination-other",
};

/** Only handwritten JSON-compatible RFC fixtures, never actual core results. */
function renamed<T>(fixture: T): T {
  return JSON.parse(
    JSON.stringify(fixture, (_key: string, value: unknown) =>
      typeof value === "string" ? (ids[value] ?? value) : value,
    ),
  ) as T;
}

test("preserves custom identifiers throughout a successful delivery", () => {
  const input = renamed(scenario());
  // Verify the precondition: the core actually receives different identifiers.
  expect(input.warehouseId).toBe("warehouse-other");
  expect(input.runId).toBe("run-other");
  expect(input.map.mapId).toBe("map-other");
  expect(input.map.initialRobot.id).toBe("robot-other");
  expect(input.task).toStrictEqual({
    id: "task-other",
    pickupStationId: "station-source-other",
    deliveryStationId: "station-destination-other",
  });
  const result = unchanged(input, createInitialState);
  expect(result).toStrictEqual({ ok: true, state: renamed(initial()) });
  ensure(result.ok);
  let state = result.state;
  for (let tick = 1; tick <= 13; tick += 1) {
    const next = unchanged(state, step);
    assertStep(next, renamed(stateAt(tick)), renamed(expectedEvents(tick)));
    state = next.nextState;
  }
  assertStep(unchanged(state, step), renamed(stateAt(13)), []);
});

test("station roles follow task references when pickup and delivery are swapped", () => {
  const input = scenario();
  input.task.pickupStationId = "delivery-1";
  input.task.deliveryStationId = "pickup-1";
  expect(input.map.stations.map((station) => station.id)).toStrictEqual([
    "pickup-1",
    "delivery-1",
  ]);
  const created = unchanged(input, createInitialState);
  expect(created).toStrictEqual({ ok: true, state: initial(input) });
  ensure(created.ok);
  let state = created.state;
  const assigned = unchanged(state, step);
  expect(assigned.events).toStrictEqual([
    {
      ...event("task_assigned", { x: 0, y: 1 }),
      pickupStationId: "delivery-1",
      deliveryStationId: "pickup-1",
    },
  ]);
  state = assigned.nextState;

  // Expected routes are literal data; station array order remains unchanged.
  const legs = [
    {
      route: cells([1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [4, 3]),
      from: { x: 0, y: 1 },
      phase: "to_pickup",
      stationId: "delivery-1",
      eventType: "cargo_picked_up",
    },
    {
      route: cells([4, 2], [4, 1]),
      from: { x: 4, y: 3 },
      phase: "to_delivery",
      stationId: "pickup-1",
      eventType: "task_completed",
    },
  ] as const;
  for (const leg of legs) {
    const planned = unchanged(state, step);
    expect(planned.nextState.robot.position).toStrictEqual(leg.from);
    expect(planned.nextState.route).toStrictEqual(leg.route);
    expect(planned.nextState.task.phase).toBe(leg.phase);
    expect(planned.events).toStrictEqual([]);
    state = planned.nextState;
    for (const [index, position] of leg.route.entries()) {
      const moved = unchanged(state, step);
      expect(moved.nextState.robot.position).toStrictEqual(position);
      expect(moved.nextState.route).toStrictEqual(leg.route.slice(index + 1));
      expect(moved.nextState.task.phase).toBe(leg.phase);
      expect(moved.events).toStrictEqual([]);
      state = moved.nextState;
    }
    const handled = unchanged(state, step);
    expect(handled.nextState.robot.position).toStrictEqual(
      state.robot.position,
    );
    expect(handled.nextState.robot.carryingTaskId).toBe(
      leg.eventType === "cargo_picked_up" ? "task-1" : null,
    );
    expect(handled.events).toStrictEqual([
      {
        ...event(leg.eventType, state.robot.position),
        stationId: leg.stationId,
      },
    ]);
    state = handled.nextState;
  }
  expect(state.task.status).toBe("completed");
  expect(state.tick).toBe(13);
  assertStep(unchanged(state, step), state, []);
});

for (const phase of ["pickup", "delivery"] as const) {
  test(`preserves custom identifiers in ${phase} NO_PATH state, cargo and events`, () => {
    const input = renamed(blockedScenario(phase));
    const created = unchanged(input, createInitialState);
    expect(created).toStrictEqual({
      ok: true,
      state: renamed(initial(blockedScenario(phase))),
    });
    ensure(created.ok);
    let state = created.state;
    const terminal = failure(phase);
    ensure(terminal.task.error);
    const finalTick = phase === "pickup" ? 2 : 8;
    for (let tick = 1; tick <= finalTick; tick += 1) {
      const next = unchanged(state, step);
      expect(next.nextState.tick).toBe(tick);
      expect(next.nextState.warehouseId).toBe("warehouse-other");
      expect(next.nextState.runId).toBe("run-other");
      expect(next.nextState.map).toStrictEqual(input.map);
      expect(next.nextState.robot.id).toBe("robot-other");
      expect(next.nextState.task.id).toBe("task-other");
      expect(next.nextState.task.assignedRobotId).toBe("robot-other");
      if (tick === finalTick) {
        assertStep(
          next,
          renamed(terminal),
          renamed([
            event("task_failed", terminal.robot.position, terminal.task.error),
          ]),
        );
      } else if (tick === 1) {
        expect(next.events).toStrictEqual(
          renamed([event("task_assigned", { x: 0, y: 1 })]),
        );
      } else if (phase === "delivery" && tick === 7) {
        expect(next.events).toStrictEqual(
          renamed([event("cargo_picked_up", { x: 4, y: 1 })]),
        );
      } else {
        expect(next.events).toStrictEqual([]);
      }
      state = next.nextState;
    }
    assertStep(unchanged(state, step), renamed(terminal), []);
  });
}
