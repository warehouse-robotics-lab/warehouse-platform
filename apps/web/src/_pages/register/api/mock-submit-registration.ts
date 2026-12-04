// Заглушка этапа тестов: поведение добавляется в задаче 4.2.
/* eslint-disable @typescript-eslint/no-unused-vars -- заглушка не использует параметры */

export type RegistrationResult = "success" | "email-taken" | "technical-error";

export type RegistrationData = {
  name: string;
  email: string;
  password: string;
};

export type SubmitRegistration = (
  data: RegistrationData,
) => Promise<RegistrationResult>;

export function createMockSubmitRegistration(_config: {
  result: RegistrationResult;
  delayMs: number;
}): SubmitRegistration {
  return () => new Promise<RegistrationResult>(() => {});
}
