import { expect, it } from "vitest";

import { getFieldErrorText } from "./field-error-texts";

// Таблица текстов — design.md, решение 6.
it.each([
  ["name", "REQUIRED", "Укажите имя"],
  ["name", "NAME_TOO_SHORT", "Минимум 2 символа"],
  ["name", "NAME_TOO_LONG", "Максимум 64 символа"],
  ["email", "REQUIRED", "Укажите почту"],
  ["email", "EMAIL_INVALID", "Проверьте формат почты"],
  ["email", "EMAIL_ALREADY_TAKEN", "Эта почта уже зарегистрирована"],
  ["password", "REQUIRED", "Укажите пароль"],
  ["password", "PASSWORD_TOO_SHORT", "Минимум 8 символов"],
  ["password", "PASSWORD_TOO_LONG", "Максимум 36 символов"],
  ["password", "PASSWORD_WEAK", "Пароль не соответствует требованиям"],
] as const)("%s, %s → «%s»", (field, code, text) => {
  expect(getFieldErrorText(field, code)).toBe(text);
});
