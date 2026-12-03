import { z } from "zod";

import {
  createErrorResponse,
  fieldCodeSchema,
  type ErrorResponse,
  type FieldCode,
  type FieldViolations,
} from "./error-contract";

export type RegisterInput = {
  email?: string;
  password?: string;
  name?: string;
};

export type LoginInput = {
  email?: string;
  password?: string;
};

const registerStructureSchema = z.strictObject({
  email: z.string().optional(),
  password: z.string().optional(),
  name: z.string().optional(),
});

const loginStructureSchema = z.strictObject({
  email: z.string().optional(),
  password: z.string().optional(),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStructure<T>(
  input: unknown,
  schema: z.ZodType<T>,
): T | ErrorResponse {
  const candidate = input === undefined ? {} : input;
  if (!isRecord(candidate)) {
    return createErrorResponse("INVALID_REQUEST");
  }
  const result = schema.safeParse(candidate);
  return result.success ? result.data : createErrorResponse("INVALID_REQUEST");
}

export function parseRegisterStructure(
  input: unknown,
): RegisterInput | ErrorResponse {
  return parseStructure(input, registerStructureSchema);
}

export function parseLoginStructure(
  input: unknown,
): LoginInput | ErrorResponse {
  return parseStructure(input, loginStructureSchema);
}

function fieldViolationsFromIssues(
  issues: readonly {
    path: readonly PropertyKey[];
    message: string;
  }[],
): FieldViolations {
  const fields: FieldViolations = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (field !== "email" && field !== "password" && field !== "name") {
      continue;
    }
    const code = fieldCodeSchema.safeParse(issue.message);
    if (code.success) {
      addViolation(fields, field, code.data);
    }
  }
  return fields;
}

function addViolation(
  fields: FieldViolations,
  field: keyof FieldViolations,
  code: FieldCode,
): void {
  const current = fields[field] ?? [];
  fields[field] = [...current, code];
}

export function validationErrorFromIssues(
  issues: readonly {
    path: readonly PropertyKey[];
    message: string;
  }[],
): ErrorResponse {
  return createErrorResponse(
    "VALIDATION_FAILED",
    fieldViolationsFromIssues(issues),
  );
}

export type ValidationResult<T> = T | ErrorResponse;
