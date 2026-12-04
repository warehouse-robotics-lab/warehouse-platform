import type { FieldErrorCodes, RegistrationField } from "./registration-schema";

// Заглушка этапа тестов: таблица текстов добавляется в задаче 4.1.
/* eslint-disable @typescript-eslint/no-unused-vars -- заглушка не использует параметры */

export function getFieldErrorText<Field extends RegistrationField>(
  _field: Field,
  _code: FieldErrorCodes[Field],
): string {
  return "";
}
