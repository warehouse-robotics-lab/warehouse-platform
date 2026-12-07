import type { Cell } from "../types.js";

export class InputStructureError extends Error {
  constructor(
    readonly field: string,
    readonly reason: "REQUIRED" | "INVALID_TYPE",
  ) {
    super(`${field}: ${reason}`);
  }
}

export function readObject(
  value: unknown,
  field: string,
): Record<string, unknown> {
  if (value === undefined) throw new InputStructureError(field, "REQUIRED");

  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new InputStructureError(field, "INVALID_TYPE");
  }

  return value as Record<string, unknown>;
}

export function readString(value: unknown, field: string): string {
  if (value === undefined) throw new InputStructureError(field, "REQUIRED");

  if (typeof value !== "string")
    throw new InputStructureError(field, "INVALID_TYPE");

  return value;
}

export function readNumber(value: unknown, field: string): number {
  if (value === undefined) throw new InputStructureError(field, "REQUIRED");

  if (typeof value !== "number")
    throw new InputStructureError(field, "INVALID_TYPE");

  return value;
}

export function readArray(value: unknown, field: string): unknown[] {
  if (value === undefined) throw new InputStructureError(field, "REQUIRED");

  if (!Array.isArray(value))
    throw new InputStructureError(field, "INVALID_TYPE");

  return value;
}

export function readCell(value: unknown, field: string): Cell {
  const source = readObject(value, field);

  return {
    x: readNumber(source.x, `${field}.x`),
    y: readNumber(source.y, `${field}.y`),
  };
}
