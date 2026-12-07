import type { SimulationState, StepResult } from "./types.js";
import { computeTransition } from "./internal/transition.js";

export function step(state: SimulationState): StepResult {
  if (
    state.status === "paused" ||
    state.task.status === "completed" ||
    state.task.status === "failed"
  ) {
    return { nextState: state, events: [] };
  }

  return computeTransition(state);
}
