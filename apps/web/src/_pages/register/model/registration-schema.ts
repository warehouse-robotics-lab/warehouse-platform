import { z } from "zod";

/** Коды нарушений по полям, как в спецификации `user-credentials` (#61). */
export type FieldErrorCodes = {
  name: "REQUIRED" | "NAME_TOO_SHORT" | "NAME_TOO_LONG";
  email: "REQUIRED" | "EMAIL_INVALID" | "EMAIL_ALREADY_TAKEN";
  password:
    "REQUIRED" | "PASSWORD_TOO_SHORT" | "PASSWORD_TOO_LONG" | "PASSWORD_WEAK";
};

export type RegistrationField = keyof FieldErrorCodes;

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 64;
const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 36;

/**
 * «@» с непустыми частями до и после, без пробелов. Разделитель — последний
 * «@», точка в домене не требуется. Временное правило формы на тестовом
 * обработчике: в F2 его заменит общая схема из `@warehouse/contracts`.
 */
const EMAIL_PATTERN = /^\S+@[^\s@]+$/u;

/** Каждого вида символов в пароле должно быть хотя бы по одному. */
const PASSWORD_CHARACTER_KINDS = [
  /\p{Lu}/u, // заглавная буква
  /\p{Ll}/u, // строчная буква
  /\p{Nd}/u, // цифра
  /[^\p{L}\p{Nd} ]/u, // специальный символ, пробел не считается
];

/** Длина в кодовых точках: эмодзи — один символ, а в `.length` — два. */
function countCodePoints(value: string) {
  return Array.from(value).length;
}

function getNameErrorCode(name: string): FieldErrorCodes["name"] | undefined {
  const length = countCodePoints(name);

  if (length === 0) return "REQUIRED";
  if (length < NAME_MIN_LENGTH) return "NAME_TOO_SHORT";
  if (length > NAME_MAX_LENGTH) return "NAME_TOO_LONG";

  return undefined;
}

function getEmailErrorCode(
  email: string,
): FieldErrorCodes["email"] | undefined {
  if (email === "") return "REQUIRED";
  if (countCodePoints(email) > EMAIL_MAX_LENGTH) return "EMAIL_INVALID";
  if (!EMAIL_PATTERN.test(email)) return "EMAIL_INVALID";

  return undefined;
}

function getPasswordErrorCode(
  password: string,
): FieldErrorCodes["password"] | undefined {
  const length = countCodePoints(password);

  if (length === 0) return "REQUIRED";
  if (length < PASSWORD_MIN_LENGTH) return "PASSWORD_TOO_SHORT";
  if (length > PASSWORD_MAX_LENGTH) return "PASSWORD_TOO_LONG";
  if (!PASSWORD_CHARACTER_KINDS.every((kind) => kind.test(password))) {
    return "PASSWORD_WEAK";
  }

  return undefined;
}

/**
 * Проверка поля, которая выдаёт не больше одного нарушения: первое в порядке
 * #61 — обязательность, длина, состав. Код нарушения передаётся в `message`,
 * текст для него берётся из `field-error-texts.ts`.
 */
function reportFirstViolation(
  getErrorCode: (value: string) => string | undefined,
) {
  return (value: string, ctx: z.RefinementCtx<string>) => {
    const code = getErrorCode(value);

    if (code) ctx.addIssue({ code: "custom", message: code });
  };
}

/**
 * Правила полей регистрации. Имя и почта нормализуются до проверки, поэтому
 * их длина считается без крайних пробелов. Пароль не меняется. Значения после
 * разбора — нормализованные, их получает обработчик отправки.
 */
export const registrationSchema = z.object({
  name: z.string().trim().superRefine(reportFirstViolation(getNameErrorCode)),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .superRefine(reportFirstViolation(getEmailErrorCode)),
  password: z.string().superRefine(reportFirstViolation(getPasswordErrorCode)),
});

export type RegistrationFormValues = z.input<typeof registrationSchema>;
