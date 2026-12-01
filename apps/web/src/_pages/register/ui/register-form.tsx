"use client";

import type { SubmitRegistration } from "../api/mock-submit-registration";

// Заглушка этапа тестов: форма добавляется в задаче 4.3.
/* eslint-disable @typescript-eslint/no-unused-vars -- заглушка не использует параметры */

export type RegisterFormProps = {
  submitRegistration: SubmitRegistration;
  onSuccess: () => void;
  configurationError?: string;
};

export function RegisterForm(_props: RegisterFormProps) {
  return null;
}
