import { expect, test } from "@jest/globals";
import { applyControl, step } from "../src/index.js";
import { assertStep, failure, stateAt, unchanged } from "./fixtures.js";

const states = [
  stateAt(0),
  stateAt(3),
  stateAt(8),
  stateAt(9),
  stateAt(11),
  stateAt(13),
  failure("pickup"),
  failure("delivery"),
];

for (const source of states) {
  test(`control: ${source.task.phase} at tick ${source.tick} supports pause, retries and resume`, () => {
    const expectedPaused = {
      ...structuredClone(source),
      status: "paused" as const,
    };
    const paused = unchanged(structuredClone(source), (input) =>
      applyControl(input, { type: "pause" }),
    );
    expect(paused).toStrictEqual(expectedPaused);
    expect(
      unchanged(paused, (input) => applyControl(input, { type: "pause" })),
    ).toStrictEqual(expectedPaused);
    assertStep(unchanged(paused, step), expectedPaused, []);
    const resumed = unchanged(paused, (input) =>
      applyControl(input, { type: "resume" }),
    );
    expect(resumed).toStrictEqual(source);
    expect(
      unchanged(resumed, (input) => applyControl(input, { type: "resume" })),
    ).toStrictEqual(source);
    if (source.task.status === "completed" || source.task.status === "failed") {
      assertStep(unchanged(resumed, step), source, []);
    }
  });
}

for (const tick of [3, 11]) {
  test(`resumes from tick ${tick} to ${tick + 1} without accumulating paused ticks`, () => {
    const source = stateAt(tick);
    const paused = applyControl(source, { type: "pause" });
    for (let repeat = 0; repeat < 4; repeat += 1)
      assertStep(step(paused), paused, []);
    const resumed = applyControl(paused, { type: "resume" });
    assertStep(step(resumed), stateAt(tick + 1), []);
  });
}
