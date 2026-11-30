import { expect, test } from "@jest/globals";
import { computeTransition } from "../src/internal/transition.js";
import { assertStep, event, stateAt, unchanged } from "./fixtures.js";

// Q4: internal fixtures only; they are never passed to the public step function.
for (const phase of ["pickup", "delivery"] as const) {
  test(`internal ${phase} transition: empty-route planning is separate from cargo handling`, () => {
    const fixture = stateAt(phase === "pickup" ? 1 : 9);
    fixture.tick = 5;
    fixture.robot.position =
      phase === "pickup" ? { x: 4, y: 1 } : { x: 4, y: 3 };
    const planned = structuredClone(fixture);
    planned.tick = 6;
    planned.task.phase = phase === "pickup" ? "to_pickup" : "to_delivery";
    const first = unchanged(fixture, computeTransition);
    assertStep(first, planned, []);
    const expected = structuredClone(planned);
    expected.tick = 7;
    if (phase === "pickup") {
      expected.robot.carryingTaskId = "task-1";
      expected.task.phase = "plan_delivery";
    } else {
      expected.robot.carryingTaskId = null;
      expected.robot.status = "idle";
      expected.task.status = "completed";
      expected.task.phase = "done";
    }
    const next = unchanged(first.nextState, computeTransition);
    assertStep(next, expected, [
      event(
        phase === "pickup" ? "cargo_picked_up" : "task_completed",
        expected.robot.position,
      ),
    ]);
    expect(fixture.tick).toBe(5);
  });
}
