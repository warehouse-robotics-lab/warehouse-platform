import { z } from "zod";

import { CURRENT_USER_ERROR_MESSAGES } from "../current-user/errors";
import { LOGIN_ERROR_MESSAGES } from "../login/errors";
import { REGISTER_ERROR_MESSAGES } from "../register/errors";

const SHARED_ERROR_MESSAGES = {
  INVALID_REQUEST: "Некорректный запрос",
  VALIDATION_FAILED: "Проверьте поля формы",
  CSRF_REJECTED: "Источник запроса недопустим",
  ROUTE_NOT_FOUND: "Маршрут не найден",
  METHOD_NOT_ALLOWED: "Метод не поддерживается",
  SERVICE_UNAVAILABLE: "Сервис временно недоступен. Повторите позже.",
  INTERNAL_ERROR: "Внутренняя ошибка сервера",
} as const;

export type ErrorCode =
  | keyof typeof SHARED_ERROR_MESSAGES
  | keyof typeof LOGIN_ERROR_MESSAGES
  | keyof typeof REGISTER_ERROR_MESSAGES
  | keyof typeof CURRENT_USER_ERROR_MESSAGES;

export const ERROR_MESSAGES = {
  INVALID_REQUEST: SHARED_ERROR_MESSAGES.INVALID_REQUEST,
  VALIDATION_FAILED: SHARED_ERROR_MESSAGES.VALIDATION_FAILED,
  ...REGISTER_ERROR_MESSAGES,
  ...LOGIN_ERROR_MESSAGES,
  ...CURRENT_USER_ERROR_MESSAGES,
  CSRF_REJECTED: SHARED_ERROR_MESSAGES.CSRF_REJECTED,
  ROUTE_NOT_FOUND: SHARED_ERROR_MESSAGES.ROUTE_NOT_FOUND,
  METHOD_NOT_ALLOWED: SHARED_ERROR_MESSAGES.METHOD_NOT_ALLOWED,
  SERVICE_UNAVAILABLE: SHARED_ERROR_MESSAGES.SERVICE_UNAVAILABLE,
  INTERNAL_ERROR: SHARED_ERROR_MESSAGES.INTERNAL_ERROR,
} as const satisfies Record<ErrorCode, string>;

export const errorCodeSchema = z.enum(
  Object.keys(ERROR_MESSAGES) as [ErrorCode, ...ErrorCode[]],
);

export const fieldCodeSchema = z.enum([
  "REQUIRED",
  "EMAIL_INVALID",
  "EMAIL_ALREADY_TAKEN",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "PASSWORD_WEAK",
  "NAME_TOO_SHORT",
  "NAME_TOO_LONG",
]);

export type FieldCode = z.infer<typeof fieldCodeSchema>;

const emailFieldCodeSchema = z.enum(["REQUIRED", "EMAIL_INVALID"]);
const passwordFieldCodeSchema = z.enum([
  "REQUIRED",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "PASSWORD_WEAK",
]);
const nameFieldCodeSchema = z.enum([
  "REQUIRED",
  "NAME_TOO_SHORT",
  "NAME_TOO_LONG",
]);

export const FIELD_CODE_ORDER = [
  "REQUIRED",
  "EMAIL_INVALID",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "NAME_TOO_SHORT",
  "NAME_TOO_LONG",
  "PASSWORD_WEAK",
  "EMAIL_ALREADY_TAKEN",
] as const satisfies readonly FieldCode[];

const fieldCodesByRank = new Map<FieldCode, number>(
  FIELD_CODE_ORDER.map((code, index) => [code, index]),
);

export function orderFieldCodes<Code extends FieldCode>(
  codes: readonly Code[],
): Code[] {
  return [...new Set(codes)].sort(
    (left, right) =>
      (fieldCodesByRank.get(left) ?? Number.MAX_SAFE_INTEGER) -
      (fieldCodesByRank.get(right) ?? Number.MAX_SAFE_INTEGER),
  );
}

function hasCanonicalFieldCodeOrder(codes: readonly FieldCode[]): boolean {
  const canonicalCodes = orderFieldCodes(codes);
  return (
    codes.length === canonicalCodes.length &&
    codes.every((code, index) => code === canonicalCodes[index])
  );
}

export const fieldViolationsSchema = z
  .strictObject({
    email: z.array(emailFieldCodeSchema).min(1).optional(),
    password: z.array(passwordFieldCodeSchema).min(1).optional(),
    name: z.array(nameFieldCodeSchema).min(1).optional(),
  })
  .refine((fields) => {
    const violations = Object.values(fields);
    return (
      violations.some((codes) => codes !== undefined) &&
      violations.every(
        (codes) =>
          codes === undefined ||
          (hasCanonicalFieldCodeOrder(codes) &&
            (!codes.includes("REQUIRED") || codes.length === 1)),
      )
    );
  });

export type FieldViolations = z.infer<typeof fieldViolationsSchema>;

function errorSchema<Code extends ErrorCode>(code: Code) {
  return z.strictObject({
    code: z.literal(code),
    message: z.literal(ERROR_MESSAGES[code]),
  });
}

export const errorResponseByCode = {
  INVALID_REQUEST: errorSchema("INVALID_REQUEST"),
  VALIDATION_FAILED: z.strictObject({
    code: z.literal("VALIDATION_FAILED"),
    message: z.literal(ERROR_MESSAGES.VALIDATION_FAILED),
    fields: fieldViolationsSchema,
  }),
  EMAIL_ALREADY_TAKEN: z.strictObject({
    code: z.literal("EMAIL_ALREADY_TAKEN"),
    message: z.literal(ERROR_MESSAGES.EMAIL_ALREADY_TAKEN),
    fields: z.strictObject({
      email: z.tuple([z.literal("EMAIL_ALREADY_TAKEN")]),
    }),
  }),
  INVALID_CREDENTIALS: errorSchema("INVALID_CREDENTIALS"),
  UNAUTHENTICATED: errorSchema("UNAUTHENTICATED"),
  CSRF_REJECTED: errorSchema("CSRF_REJECTED"),
  TOO_MANY_ATTEMPTS: errorSchema("TOO_MANY_ATTEMPTS"),
  EMAIL_RATE_LIMITED: errorSchema("EMAIL_RATE_LIMITED"),
  REGISTRATION_RATE_LIMITED: errorSchema("REGISTRATION_RATE_LIMITED"),
  ROUTE_NOT_FOUND: errorSchema("ROUTE_NOT_FOUND"),
  METHOD_NOT_ALLOWED: errorSchema("METHOD_NOT_ALLOWED"),
  SERVICE_UNAVAILABLE: errorSchema("SERVICE_UNAVAILABLE"),
  INTERNAL_ERROR: errorSchema("INTERNAL_ERROR"),
} satisfies Record<ErrorCode, z.ZodType>;

export const errorResponseSchema = z.union(
  Object.values(errorResponseByCode) as [
    (typeof errorResponseByCode)[ErrorCode],
    ...(typeof errorResponseByCode)[ErrorCode][],
  ],
);

export type ErrorResponse = z.infer<typeof errorResponseSchema>;

export function createErrorResponse(
  code: ErrorCode,
  fields?: FieldViolations,
): ErrorResponse {
  let body: Record<string, unknown> = {
    code,
    message: ERROR_MESSAGES[code],
  };

  if (code === "VALIDATION_FAILED") {
    const sortedFields: FieldViolations = {};
    if (fields?.email !== undefined) {
      sortedFields.email = orderFieldCodes(fields.email);
    }
    if (fields?.password !== undefined) {
      sortedFields.password = orderFieldCodes(fields.password);
    }
    if (fields?.name !== undefined) {
      sortedFields.name = orderFieldCodes(fields.name);
    }
    body = { ...body, fields: sortedFields };
  } else if (code === "EMAIL_ALREADY_TAKEN") {
    body = {
      ...body,
      fields: { email: ["EMAIL_ALREADY_TAKEN"] },
    };
  } else if (fields !== undefined) {
    body = { ...body, fields };
  }

  return errorResponseByCode[code].parse(body);
}
