import type { RegistrationResult } from "../api/mock-submit-registration";

export type RegistrationMockConfig =
  { ok: true; result: RegistrationResult; delayMs: number } | { ok: false };

const DEFAULT_RESULT = "success";
const DEFAULT_DELAY_MS = "1500";
const MAX_DELAY_MS = 10000;
/** Задержка записывается только цифрами: без пробелов, знака, точки и экспоненты. */
const DELAY_PATTERN = /^\d+$/;

const REGISTRATION_RESULTS: readonly RegistrationResult[] = [
  "success",
  "email-taken",
  "technical-error",
];

function isRegistrationResult(value: string): value is RegistrationResult {
  return REGISTRATION_RESULTS.some((known) => known === value);
}

/**
 * Разбирает настройки тестового обработчика из переменных окружения
 * (design.md, решение 7). Значение по умолчанию подставляется только
 * для отсутствующей переменной; пустая строка — ошибка настройки.
 * Код повторяет `parseLoginMockConfig` входа: общий разбор выделяется
 * при переводе входа на общие компоненты.
 */
export function parseRegistrationMockConfig({
  result,
  delayMs,
}: {
  result: string | undefined;
  delayMs: string | undefined;
}): RegistrationMockConfig {
  const resolvedResult = result ?? DEFAULT_RESULT;
  const rawDelay = delayMs ?? DEFAULT_DELAY_MS;

  if (!isRegistrationResult(resolvedResult)) {
    return { ok: false };
  }

  if (!DELAY_PATTERN.test(rawDelay)) {
    return { ok: false };
  }

  const delay = Number(rawDelay);

  if (delay > MAX_DELAY_MS) {
    return { ok: false };
  }

  return { ok: true, result: resolvedResult, delayMs: delay };
}
