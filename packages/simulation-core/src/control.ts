import type { Control, SimulationState } from "./types.js";

export function applyControl(
  state: SimulationState,
  command: Control,
): SimulationState {
  return { ...state, status: command.type === "pause" ? "paused" : "running" };
}
