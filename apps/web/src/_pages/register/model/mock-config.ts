import type { RegistrationResult } from "../api/mock-submit-registration";

// Заглушка этапа тестов: поведение добавляется в задаче 4.2.
/* eslint-disable @typescript-eslint/no-unused-vars -- заглушка не использует параметры */

export type RegistrationMockConfig =
  { ok: true; result: RegistrationResult; delayMs: number } | { ok: false };

export function parseRegistrationMockConfig(_env: {
  result: string | undefined;
  delayMs: string | undefined;
}): RegistrationMockConfig {
  // Постоянное значение: настройки по умолчанию без разбора переменных.
  return { ok: true, result: "success", delayMs: 1500 };
}
