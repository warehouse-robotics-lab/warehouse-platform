import { z } from "zod";

// Заглушка этапа тестов: правила полей и нормализация добавляются в задаче 4.1.

/** Коды нарушений по полям, как в спецификации `user-credentials` (#61). */
export type FieldErrorCodes = {
  name: "REQUIRED" | "NAME_TOO_SHORT" | "NAME_TOO_LONG";
  email: "REQUIRED" | "EMAIL_INVALID" | "EMAIL_ALREADY_TAKEN";
  password:
    "REQUIRED" | "PASSWORD_TOO_SHORT" | "PASSWORD_TOO_LONG" | "PASSWORD_WEAK";
};

export type RegistrationField = keyof FieldErrorCodes;

export const registrationSchema = z.object({
  name: z.string(),
  email: z.string(),
  password: z.string(),
});

export type RegistrationFormValues = z.input<typeof registrationSchema>;
