import type { Cell } from "./types.js";

type RobotSnapshot = {
  id: string;
  status: "idle" | "busy" | "waiting" | "broken" | "discharged" | "accident";
  position: Cell;
  route: Cell[];
};
export type RunView = {
  runId: string;
  tick: number;
  status: "running" | "paused";
  robots: RobotSnapshot[];
};
export type RobotMotion =
  | { kind: "snap"; at: Cell; finishCurrent: boolean }
  | { kind: "tween"; from: Cell; to: Cell; durationMs: number };
export type AnimationSlice = Omit<RobotSnapshot, "position"> & {
  motion: RobotMotion;
};

export function sameCell(a: Cell, b: Cell) {
  return a.x === b.x && a.y === b.y;
}

function motionFor(
  previous: RunView | null,
  next: RunView,
  robot: RobotSnapshot,
  stepIntervalMs: number,
): RobotMotion {
  const to = robot.position;
  const snap: RobotMotion = { kind: "snap", at: to, finishCurrent: false };
  if (!previous || previous.runId !== next.runId) return snap;
  const before = previous.robots.find((candidate) => candidate.id === robot.id);
  if (!before) return snap;
  if (next.status === "paused") return { ...snap, finishCurrent: true };
  const delta = next.tick - previous.tick;
  const from = before.position;
  if ((delta === 0 || delta === 1) && sameCell(from, to))
    return { kind: "tween", from, to, durationMs: 0 };
  const first = before.route[0];
  if (
    delta === 1 &&
    first &&
    sameCell(first, to) &&
    Math.abs(to.x - from.x) + Math.abs(to.y - from.y) === 1
  )
    return { kind: "tween", from, to, durationMs: stepIntervalMs };
  return snap;
}

export function toAnimationSlice(
  previous: RunView | null,
  next: RunView,
  stepIntervalMs: number,
): AnimationSlice[] {
  return next.robots.map((robot) => ({
    id: robot.id,
    status: robot.status,
    route: robot.route,
    motion: motionFor(previous, next, robot, stepIntervalMs),
  }));
}
