import type {
  Control,
  InitialStateResult,
  PathResult,
  SimulationState,
  StepResult,
} from "./types.js";
export type * from "./types.js";

// Только согласуемый интерфейс #44: никакое поведение ядра здесь не реализовано.
export function createInitialState(input: unknown): InitialStateResult {
  void input;
  throw new Error("Not implemented: createInitialState (#45)");
}

export function findRoute(input: unknown): PathResult {
  void input;
  throw new Error("Not implemented: findRoute (#45)");
}

export function applyControl(
  state: SimulationState,
  command: Control,
): SimulationState {
  void state;
  void command;
  throw new Error("Not implemented: applyControl (#45)");
}

export function step(state: SimulationState): StepResult {
  void state;
  throw new Error("Not implemented: step (#45)");
}
