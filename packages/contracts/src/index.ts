export {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "./auth/shared/constants";
export {
  ERROR_MESSAGES,
  FIELD_CODE_ORDER,
  createErrorResponse,
  errorCodeSchema,
  errorResponseByCode,
  errorResponseSchema,
  fieldCodeSchema,
  fieldViolationsSchema,
  orderFieldCodes,
} from "./auth/shared/error-contract";
export type {
  ErrorCode,
  ErrorResponse,
  FieldCode,
  FieldViolations,
} from "./auth/shared/error-contract";
export { userResponseSchema, userSchema } from "./entities/user/schema";
export type { User, UserResponse } from "./entities/user/schema";
export { loginRequestSchema, validateLoginRequest } from "./auth/login";
export type { LoginRequest } from "./auth/login";
export {
  registerRequestSchema,
  validateRegisterRequest,
} from "./auth/register";
export type { RegisterRequest } from "./auth/register";
export { normalizeEmail, normalizeName } from "./auth/shared/field-rules";
export type { ValidationResult } from "./auth/shared/request-validation";
