import { useLayoutEffect, useRef, useState } from "react";
import { Circle, Line } from "react-konva";
import { CELL_SIZE_PX, ROBOT_COLOR, LABEL_ACTIVE_COLOR } from "../consts.js";
import {
  sameCell,
  type AnimationSlice,
  type RobotMotion,
} from "../projection.js";
import type { Cell } from "../types.js";

type Tween = Extract<RobotMotion, { kind: "tween" }>;
type Scene = { position: Cell; target: Cell; route: Cell[] };
type Step = {
  motion: Tween;
  started: number;
  route: Cell[];
  pending?: AnimationSlice;
};

function initial({ motion, route }: AnimationSlice): Scene {
  if (motion.kind === "snap")
    return { position: motion.at, target: motion.at, route };
  return { position: motion.from, target: motion.to, route };
}

// One active segment and at most one continuation. Its identity also guards
// against a cancelled frame that was already dispatched by the browser.
function createPlayback(
  initialPosition: Cell,
  render: (scene: Scene) => void,
  onMotionEnd: () => void,
) {
  let active: Step | null = null;
  let frame: number | null = null;
  let currentPosition = initialPosition;

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    active = null;
    frame = null;
  }

  function show(position: Cell, target: Cell, route: Cell[]) {
    currentPosition = position;
    render({ position, target, route });
  }

  function accept(command: AnimationSlice) {
    const { motion, route } = command;
    const step = active;
    if (motion.kind === "snap") {
      if (step && motion.finishCurrent && sameCell(step.motion.to, motion.at)) {
        step.pending = command;
        return;
      }
      stop();
      show(motion.at, motion.at, route);
      if (motion.finishCurrent) onMotionEnd();
      return;
    }
    const { from, to } = motion;
    if (step) {
      const target = step.motion.to;
      if (
        step.pending?.motion.kind === "tween" &&
        (sameCell(from, target) || sameCell(to, target))
      )
        return;
      if (sameCell(to, target)) {
        step.route = route;
        delete step.pending;
        show(currentPosition, target, route);
        return;
      }
      if (sameCell(from, target)) {
        step.pending = command;
        return;
      }
      stop();
      show(to, to, route);
      onMotionEnd();
      return;
    }
    if (sameCell(from, to) || motion.durationMs <= 0) {
      show(to, to, route);
      return;
    }
    const next = { motion, route, started: performance.now() };
    active = next;
    show(from, to, route);
    frame = requestAnimationFrame((time) => advance(next, time));
  }

  function advance(step: Step, time: number) {
    if (active !== step) return;
    const { from, to, durationMs } = step.motion;
    const t = Math.max(0, (time - step.started) / durationMs);
    if (t >= 1) {
      active = null;
      frame = null;
      show(to, to, step.route);
      if (step.pending) accept(step.pending);
      else onMotionEnd();
      return;
    }
    show(
      { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
      to,
      step.route,
    );
    frame = requestAnimationFrame((next) => advance(step, next));
  }

  return { accept, stop };
}

const center = (v: number) => (v + 0.5) * CELL_SIZE_PX;
export function MovingRobot({
  command,
  onMotionEnd,
}: {
  command: AnimationSlice;
  onMotionEnd?: (() => void) | undefined;
}) {
  const end = useRef(onMotionEnd);
  useLayoutEffect(() => {
    end.current = onMotionEnd;
  }, [onMotionEnd]);
  const [scene, setScene] = useState(() => initial(command));
  const [playback] = useState(() =>
    createPlayback(scene.position, setScene, () => end.current?.()),
  );
  useLayoutEffect(() => playback.stop, [playback]);
  useLayoutEffect(() => {
    playback.accept(command);
  }, [command, playback]);
  const path = !scene.route.length
    ? []
    : sameCell(scene.position, scene.target)
      ? [scene.position, ...scene.route]
      : [scene.position, scene.target, ...scene.route];
  return (
    <>
      {path.length > 1 && (
        <Line
          points={path.flatMap((p) => [center(p.x), center(p.y)])}
          stroke={LABEL_ACTIVE_COLOR}
          strokeWidth={3}
          lineJoin="round"
          listening={false}
        />
      )}
      <Circle
        x={center(scene.position.x)}
        y={center(scene.position.y)}
        radius={CELL_SIZE_PX / 3}
        fill={ROBOT_COLOR}
        listening={false}
      />
    </>
  );
}
