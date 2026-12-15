import { expect, test, jest } from "@jest/globals";
import { applyControl, createInitialState, step } from "../src/index.js";
import {
  ensure,
  assertStep,
  beforeFailure,
  blockedScenario,
  cells,
  event,
  expectedEvents,
  failure,
  initial,
  scenario,
  stateAt,
  successfulStates,
  unchanged,
} from "./fixtures.js";

for (let tick = 0; tick < 13; tick += 1) {
  test(`step: tick ${tick} to ${tick + 1} returns the exact reference state and events`, () => {
    assertStep(
      unchanged(stateAt(tick), step),
      stateAt(tick + 1),
      expectedEvents(tick + 1),
    );
  });
}

for (const phase of ["pickup", "delivery"] as const) {
  test(`step: ${phase} NO_PATH returns the exact error, cargo, statuses and one event`, () => {
    const expected = failure(phase);
    ensure(expected.task.error);
    assertStep(unchanged(beforeFailure(phase), step), expected, [
      event("task_failed", expected.robot.position, expected.task.error),
    ]);
  });
  test(`delivery: ${phase} NO_PATH occurs after initialization and stepping without repeated events`, () => {
    const input = blockedScenario(phase);
    const result = createInitialState(input);
    ensure(result.ok);
    let state = result.state;
    const events = [];
    const finalTick = phase === "pickup" ? 2 : 8;
    for (let tick = 1; tick <= finalTick; tick += 1) {
      const next = unchanged(state, step);
      expect(next.nextState.tick).toBe(tick);
      if (phase === "delivery" && tick < finalTick) {
        const expected = initial(input);
        expected.tick = tick;
        expected.robot.status = "busy";
        expected.robot.position = {
          x: tick <= 2 ? 0 : Math.min(tick - 2, 4),
          y: 1,
        };
        expected.task.assignedRobotId = "robot-1";
        expected.task.status = "in_progress";
        expected.task.phase =
          tick === 1
            ? "plan_pickup"
            : tick === 7
              ? "plan_delivery"
              : "to_pickup";
        const route = cells([1, 1], [2, 1], [3, 1], [4, 1]);
        expected.route = tick >= 2 && tick <= 6 ? route.slice(tick - 2) : [];
        if (tick === 7) expected.robot.carryingTaskId = "task-1";
        const expectedStepEvents =
          tick === 1
            ? [event("task_assigned", { x: 0, y: 1 })]
            : tick === 7
              ? [event("cargo_picked_up", { x: 4, y: 1 })]
              : [];
        assertStep(next, expected, expectedStepEvents);
      }
      if (tick === 1)
        expect(next.events).toStrictEqual([
          event("task_assigned", { x: 0, y: 1 }),
        ]);
      else if (phase === "delivery" && tick === 7)
        expect(next.events).toStrictEqual([
          event("cargo_picked_up", { x: 4, y: 1 }),
        ]);
      else if (tick !== finalTick) expect(next.events).toStrictEqual([]);
      events.push(...next.events);
      state = next.nextState;
    }
    const expected = failure(phase);
    ensure(expected.task.error);
    expect(state).toStrictEqual(expected);
    expect(events.at(-1)).toStrictEqual(
      event("task_failed", expected.robot.position, expected.task.error),
    );
    expect(events.filter((item) => item.type === "task_failed").length).toBe(1);
    for (let repeat = 0; repeat < 3; repeat += 1)
      assertStep(unchanged(state, step), expected, []);
  });
}

test("delivery: all 13 transitions match the reference with events only at ticks 1, 9 and 13", () => {
  const result = createInitialState(scenario());
  ensure(result.ok);
  expect(result.state).toStrictEqual(initial());
  let state = result.state;
  for (let tick = 1; tick <= 13; tick += 1) {
    const next = unchanged(state, step);
    assertStep(next, stateAt(tick), expectedEvents(tick));
    state = next.nextState;
  }
  for (let repeat = 0; repeat < 3; repeat += 1)
    assertStep(unchanged(state, step), stateAt(13), []);
});

test("passing through the destination does not skip pickup", () => {
  const input = scenario();
  input.map.obstacles = [];
  input.map.stations[1]!.position = { x: 2, y: 1 };
  const created = createInitialState(input);
  ensure(created.ok);
  let state = created.state;
  for (let tick = 1; tick <= 4; tick += 1) state = step(state).nextState;
  const expected = initial(input);
  expected.tick = 4;
  expected.robot = {
    id: "robot-1",
    position: { x: 2, y: 1 },
    status: "busy",
    carryingTaskId: null,
  };
  expected.task = {
    ...input.task,
    assignedRobotId: "robot-1",
    status: "in_progress",
    phase: "to_pickup",
    error: null,
  };
  expected.route = cells([3, 1], [4, 1]);
  expect(state).toStrictEqual(expected);
  const previous = structuredClone(expected);
  previous.tick = 3;
  previous.robot.position = { x: 1, y: 1 };
  previous.route = cells([2, 1], [3, 1], [4, 1]);
  assertStep(step(previous), expected, []);
});

test("Q3: accepts value-equivalent copies of the valid state at the pickup station on tick 8", () => {
  const original = stateAt(8);
  const copy = structuredClone(original);
  const a = unchanged(original, step);
  const b = unchanged(copy, step);
  assertStep(a, stateAt(9), expectedEvents(9));
  expect(a).toStrictEqual(b);
  const paused = { ...stateAt(8), status: "paused" as const };
  expect(applyControl(original, { type: "pause" })).toStrictEqual(paused);
  expect(applyControl(copy, { type: "pause" })).toStrictEqual(paused);
  expect(
    applyControl(structuredClone(paused), { type: "resume" }),
  ).toStrictEqual(original);
});

test("recalculating tick 8 does not accumulate events or ticks", () => {
  const input = stateAt(8);
  const first = unchanged(input, step);
  const other = stateAt(0);
  other.runId = "run-other";
  other.warehouseId = "warehouse-other";
  step(other);
  const second = unchanged(input, step);
  assertStep(first, stateAt(9), expectedEvents(9));
  expect(second).toStrictEqual(first);
});

test("computes a step without clocks, randomness or fetch", () => {
  const forbidden = () => {
    throw new Error("Unexpected external dependency in the core");
  };
  jest.spyOn(Date, "now").mockImplementation(forbidden);
  jest.spyOn(Math, "random").mockImplementation(forbidden);
  jest.spyOn(globalThis, "fetch").mockImplementation(forbidden);
  assertStep(step(stateAt(8)), stateAt(9), expectedEvents(9));
});

for (const state of [
  ...successfulStates(),
  failure("pickup"),
  failure("delivery"),
]) {
  test(`paused step: ${state.task.phase} at tick ${state.tick} returns no events or mutations`, () => {
    state.status = "paused";
    assertStep(unchanged(state, step), state, []);
  });
}
