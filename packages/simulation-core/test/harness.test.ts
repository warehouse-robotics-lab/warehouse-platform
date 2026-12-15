import { expect, test } from "@jest/globals";
import {
  ensure,
  assertInputIsolation,
  assertStep,
  cells,
  expectedEvents,
  frozen,
  initial,
  scenario,
  stateAt,
  successfulStates,
} from "./fixtures.js";

test("harness: fixtures are independent and deep freezing protects nested data", () => {
  const first = scenario();
  first.map.initialRobot.position.x = 9;
  expect(scenario().map.initialRobot.position.x).toBe(0);
  const value = frozen(initial());
  expect(() => {
    value.map.obstacles.push({ x: 9, y: 9 });
  }).toThrow(expect.objectContaining({ name: "TypeError" }));
});

test("harness: the reference sequence contains 14 independent states and adjacent moves", () => {
  const states = successfulStates();
  expect(states.length).toBe(14);
  for (let tick = 1; tick < states.length; tick += 1) {
    const previous = states[tick - 1]!;
    const current = states[tick]!;
    expect(current.tick).toBe(tick);
    const distance =
      Math.abs(previous.robot.position.x - current.robot.position.x) +
      Math.abs(previous.robot.position.y - current.robot.position.y);
    ensure(distance <= 1);
    expect(current.map).toStrictEqual(scenario().map);
  }
  expect(stateAt(10).route).toStrictEqual(cells([4, 2], [4, 3]));
  expect(stateAt(11).route).toStrictEqual(cells([4, 3]));
});

test("harness: assertions reject incorrect ticks, routes, events and missing cargo", () => {
  const correct = { nextState: stateAt(9), events: expectedEvents(9) };
  assertStep(correct, stateAt(9), expectedEvents(9));
  for (const edit of [
    (value: typeof correct) => {
      value.nextState.tick += 1;
    },
    (value: typeof correct) => {
      value.nextState.route = cells([0, 0]);
    },
    (value: typeof correct) => {
      value.events = [];
    },
    (value: typeof correct) => {
      value.nextState.robot.carryingTaskId = null;
    },
  ]) {
    const broken = structuredClone(correct);
    edit(broken);
    expect(() => assertStep(broken, stateAt(9), expectedEvents(9))).toThrow();
  }
});

test("harness: isolation checks accept independent mutable and frozen results", () => {
  const input = scenario();
  const before = structuredClone(input);
  assertInputIsolation(input, initial(input), before);
  assertInputIsolation(input, frozen(initial(input)), before);
  expect(input).toStrictEqual(before);
});

test("harness: isolation checks reject a shared mutable map", () => {
  const input = scenario();
  const before = structuredClone(input);
  const shared = initial(input);
  shared.map = input.map;
  expect(() => assertInputIsolation(input, shared, before)).toThrow();
});

test("harness: isolation checks reject shared obstacle cells in a copied array", () => {
  const input = scenario();
  const before = structuredClone(input);
  const shared = initial(input);
  shared.map.obstacles = [...input.map.obstacles];
  expect(() => assertInputIsolation(input, shared, before)).toThrow();
});

test("harness: isolation checks reject input mutations made before the check", () => {
  const input = scenario();
  const before = structuredClone(input);
  input.map.obstacles[0]!.x = 9;
  expect(() => assertInputIsolation(input, initial(input), before)).toThrow();
});
