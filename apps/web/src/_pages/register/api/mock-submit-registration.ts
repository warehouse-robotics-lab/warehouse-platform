export type RegistrationResult = "success" | "email-taken" | "technical-error";

export type RegistrationData = {
  name: string;
  email: string;
  password: string;
};

export type SubmitRegistration = (
  data: RegistrationData,
) => Promise<RegistrationResult>;

/**
 * Тестовый обработчик регистрации вместо запроса к API (design.md, решение 7).
 * Каждый вызов через `delayMs` отдаёт настроенный `result`. Данные формы
 * не читаются: результат задаётся настройкой, а не значениями полей. Обработчик
 * ничего не пишет в консоль, чтобы пароль не попал в журнал браузера.
 */
export function createMockSubmitRegistration({
  result,
  delayMs,
}: {
  result: RegistrationResult;
  delayMs: number;
}): SubmitRegistration {
  return () =>
    new Promise<RegistrationResult>((resolve) => {
      setTimeout(() => resolve(result), delayMs);
    });
}
