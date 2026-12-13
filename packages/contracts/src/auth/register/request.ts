import { z } from "zod";

import {
  emailFieldSchema,
  nameFieldSchema,
  normalizeEmail,
  normalizeName,
  registerPasswordFieldSchema,
} from "../shared/field-rules";
import {
  parseRegisterStructure,
  validationErrorFromIssues,
  type ValidationResult,
} from "../shared/request-validation";

export const registerRequestSchema = z.strictObject({
  email: emailFieldSchema,
  password: registerPasswordFieldSchema,
  name: nameFieldSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export function validateRegisterRequest(
  input: unknown,
): ValidationResult<RegisterRequest> {
  const structure = parseRegisterStructure(input);
  if ("code" in structure) {
    return structure;
  }

  const result = registerRequestSchema.safeParse({
    email: structure.email ?? "",
    password: structure.password ?? "",
    name: structure.name ?? "",
  });
  if (!result.success) {
    return validationErrorFromIssues(result.error.issues);
  }

  return {
    email: normalizeEmail(result.data.email),
    password: result.data.password,
    name: normalizeName(result.data.name),
  };
}
