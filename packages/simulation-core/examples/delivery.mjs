import assert from "node:assert/strict";
import { createInitialState, step } from "../dist/index.js";

const result = createInitialState({
  warehouseId: "warehouse-1",
  runId: "run-1",
  map: {
    mapId: "map-1",
    mapVersion: 1,
    width: 20,
    height: 20,
    obstacles: [
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ],
    stations: [
      { id: "pickup-1", position: { x: 4, y: 1 } },
      { id: "delivery-1", position: { x: 4, y: 3 } },
    ],
    initialRobot: { id: "robot-1", position: { x: 0, y: 1 } },
  },
  task: {
    id: "task-1",
    pickupStationId: "pickup-1",
    deliveryStationId: "delivery-1",
  },
});

assert.equal(result.ok, true);

let state = result.state;
const eventTicks = [];

console.log(JSON.stringify({ state, events: [] }));

// Bound the example so a broken transition cannot leave it running forever.
for (let i = 0; i < 13; i++) {
  const { nextState, events } = step(state);

  state = nextState;

  if (events.length) eventTicks.push(state.tick);

  console.log(JSON.stringify({ state, events }));
}

assert.equal(state.tick, 13);
assert.equal(state.task.status, "completed");
assert.equal(state.robot.carryingTaskId, null);
assert.deepEqual(state.robot.position, { x: 4, y: 3 });
assert.deepEqual(eventTicks, [1, 9, 13]);
assert.deepEqual(step(state), { nextState: state, events: [] });
