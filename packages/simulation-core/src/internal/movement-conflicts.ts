import type { Cell, ValidationReason } from "../types.js";

export type MovementSnapshot = {
  readonly width: number;
  readonly height: number;
  readonly obstacles: readonly Readonly<Cell>[];
  readonly robots: readonly {
    readonly id: string;
    readonly position: Readonly<Cell>;
    readonly target?: Readonly<Cell> | undefined;
  }[];
};

type SnapshotError =
  | { field: "width" | "height"; reason: "INVALID_DIMENSIONS" }
  | {
      field: "obstacles";
      reason: "NOT_FINITE_INTEGER" | "OUT_OF_BOUNDS" | "DUPLICATE_CELL";
    }
  | { field: "robots.id"; reason: "INVALID_ID" | "DUPLICATE_ID" }
  | {
      field: "robots.position";
      reason: "NOT_FINITE_INTEGER" | "OUT_OF_BOUNDS" | "OVERLAP";
    };

type MovementRejection =
  | "INVALID_TARGET_COORDINATES"
  | "TARGET_OUT_OF_BOUNDS"
  | "TARGET_NOT_ADJACENT"
  | "TARGET_BLOCKED"
  | "CELL_OCCUPIED"
  | "TARGET_CONTESTED";

export type MovementDecision = {
  robotId: string;
  from: Cell;
  to: Cell;
} & ({ kind: "allowed" } | { kind: "rejected"; reason: MovementRejection });

export type MovementResult =
  | { ok: true; decisions: MovementDecision[] }
  | ({ ok: false; reason: ValidationReason } & SnapshotError);

// Test-first contract for #96. No movement logic before test review.
export function resolveMovementConflicts(
  snapshot: MovementSnapshot,
): MovementResult {
  void snapshot;
  throw new Error("Not implemented: resolveMovementConflicts");
}
