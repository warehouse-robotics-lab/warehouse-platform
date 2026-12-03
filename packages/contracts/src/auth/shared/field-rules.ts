import { z } from "zod";

import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "./constants";
import { type FieldCode } from "./error-contract";

const EMAIL_FIELD_DESCRIPTION =
  "Нормализация: удаление крайних пробелов и приведение к нижнему регистру. После нормализации email должен содержать непустые части до и после @, не содержать пробелов и иметь длину не более 254 кодовых точек.";

function codePointLength(value: string): number {
  return Array.from(value).length;
}

function hasEmailFormat(email: string): boolean {
  const atIndex = email.indexOf("@");
  return (
    atIndex > 0 &&
    atIndex < email.length - 1 &&
    !/\s/u.test(email) &&
    codePointLength(email) <= EMAIL_MAX_LENGTH
  );
}

function emailFieldCodes(rawEmail: string): FieldCode[] {
  const email = normalizeEmail(rawEmail);
  if (email.length === 0) {
    return ["REQUIRED"];
  }
  return hasEmailFormat(email) ? [] : ["EMAIL_INVALID"];
}

function registerPasswordCodes(password: string): FieldCode[] {
  if (password.length === 0) {
    return ["REQUIRED"];
  }

  const codes: FieldCode[] = [];
  const length = codePointLength(password);
  if (length < PASSWORD_MIN_LENGTH) {
    codes.push("PASSWORD_TOO_SHORT");
  }
  if (length > PASSWORD_MAX_LENGTH) {
    codes.push("PASSWORD_TOO_LONG");
  }
  if (
    !/\p{Nd}/u.test(password) ||
    !/\p{Lu}/u.test(password) ||
    !/\p{Ll}/u.test(password) ||
    !/[^\p{L}\p{N} ]/u.test(password)
  ) {
    codes.push("PASSWORD_WEAK");
  }
  return codes;
}

function nameFieldCodes(rawName: string): FieldCode[] {
  const name = normalizeName(rawName);
  if (name.length === 0) {
    return ["REQUIRED"];
  }

  const length = codePointLength(name);
  const codes: FieldCode[] = [];
  if (length < NAME_MIN_LENGTH) {
    codes.push("NAME_TOO_SHORT");
  }
  if (length > NAME_MAX_LENGTH) {
    codes.push("NAME_TOO_LONG");
  }
  return codes;
}

function refinedStringSchema(
  getCodes: (value: string) => readonly FieldCode[],
  metadata: { description: string; examples?: string[]; example?: string },
) {
  return z
    .string()
    .superRefine((value, context) => {
      for (const code of getCodes(value)) {
        context.addIssue({ code: "custom", message: code });
      }
    })
    .meta(metadata);
}

export const emailFieldSchema = refinedStringSchema(emailFieldCodes, {
  description: EMAIL_FIELD_DESCRIPTION,
  examples: ["user@example.com"],
});

export const registerPasswordFieldSchema = refinedStringSchema(
  registerPasswordCodes,
  {
    description:
      "Пароль длиной от 8 до 36 кодовых точек должен содержать цифру, заглавную и строчную букву и специальный символ; значение не нормализуется.",
    examples: ["Ab1!defg"],
  },
);

export const loginPasswordFieldSchema = refinedStringSchema(
  (password) => (password.length === 0 ? ["REQUIRED"] : []),
  {
    description:
      "При входе пароль проверяется только на наличие; длина и состав не ограничиваются, значение не нормализуется.",
    examples: ["Ab1!defg"],
  },
);

export const nameFieldSchema = refinedStringSchema(nameFieldCodes, {
  description:
    "После удаления крайних пробелов имя должно содержать от 2 до 64 кодовых точек; внутренние пробелы сохраняются.",
  examples: ["Иван Петров"],
});

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeName(name: string): string {
  return name.trim();
}
