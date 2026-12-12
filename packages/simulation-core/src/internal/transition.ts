import { findRoute } from "../pathfinding.js";
import type { DomainEvent, SimulationState, StepResult } from "../types.js";

/** One active transition; also used to test zero-length legs internally (Q4). */
export function computeTransition(state: SimulationState): StepResult {
  const nextState = structuredClone(state);
  const { task, robot, map } = nextState;
  const events: DomainEvent[] = [];

  const context = {
    warehouseId: state.warehouseId,
    runId: state.runId,
    taskId: task.id,
    robotId: robot.id,
    position: { ...robot.position },
  };

  switch (task.phase) {
    case "unassigned":
      task.assignedRobotId = robot.id;
      task.status = "in_progress";
      task.phase = "plan_pickup";
      robot.status = "busy";

      events.push({
        ...context,
        type: "task_assigned",
        pickupStationId: task.pickupStationId,
        deliveryStationId: task.deliveryStationId,
      });

      break;

    case "plan_pickup":
    case "plan_delivery": {
      const phase = task.phase === "plan_pickup" ? "pickup" : "delivery";
      const targetStationId =
        phase === "pickup" ? task.pickupStationId : task.deliveryStationId;
      const station = map.stations.find(({ id }) => id === targetStationId);

      if (!station)
        throw new Error(`Invalid state: station ${targetStationId} is missing`);

      const result = findRoute({
        width: map.width,
        height: map.height,
        obstacles: map.obstacles,
        from: robot.position,
        goal: station.position,
      });

      if (result.kind === "invalid-input") {
        throw new Error(`Invalid state: ${result.field}: ${result.reason}`);
      }

      if (result.kind === "found") {
        nextState.route = result.route;
        task.phase = phase === "pickup" ? "to_pickup" : "to_delivery";
      } else {
        task.status = "failed";
        task.phase = "failed";

        task.error = {
          code: "NO_PATH",
          phase,
          from: result.from,
          goal: result.goal,
          targetStationId,
        };

        nextState.route = [];
        robot.status = phase === "pickup" ? "idle" : "waiting";

        events.push({
          ...context,
          type: "task_failed",
          error: structuredClone(task.error),
        });
      }

      break;
    }

    case "to_pickup":
    case "to_delivery": {
      const nextCell = nextState.route.shift();

      if (nextCell) {
        robot.position = nextCell;
      } else if (task.phase === "to_pickup") {
        robot.carryingTaskId = task.id;
        task.phase = "plan_delivery";

        events.push({
          ...context,
          type: "cargo_picked_up",
          stationId: task.pickupStationId,
        });
      } else {
        robot.carryingTaskId = null;
        robot.status = "idle";

        task.status = "completed";
        task.phase = "done";

        events.push({
          ...context,
          type: "task_completed",
          stationId: task.deliveryStationId,
        });
      }

      break;
    }

    case "done":
    case "failed":
      return { nextState: state, events: [] };
  }

  nextState.tick++;

  return { nextState, events };
}
