import { z } from "zod";

import {
  emailFieldSchema,
  loginPasswordFieldSchema,
  normalizeEmail,
} from "../shared/field-rules";
import {
  parseLoginStructure,
  validationErrorFromIssues,
  type ValidationResult,
} from "../shared/request-validation";

export const loginRequestSchema = z.strictObject({
  email: emailFieldSchema,
  password: loginPasswordFieldSchema,
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export function validateLoginRequest(
  input: unknown,
): ValidationResult<LoginRequest> {
  const structure = parseLoginStructure(input);
  if ("code" in structure) {
    return structure;
  }

  const result = loginRequestSchema.safeParse({
    email: structure.email ?? "",
    password: structure.password ?? "",
  });
  if (!result.success) {
    return validationErrorFromIssues(result.error.issues);
  }

  return {
    email: normalizeEmail(result.data.email),
    password: result.data.password,
  };
}
