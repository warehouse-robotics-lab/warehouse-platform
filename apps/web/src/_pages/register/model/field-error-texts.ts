import type { FieldErrorCodes, RegistrationField } from "./registration-schema";

type FieldErrorTexts = {
  [Field in RegistrationField]: Record<FieldErrorCodes[Field], string>;
};

/**
 * Тексты ошибок полей по кодам #61 (design.md, решение 6). Тексты короткие,
 * чтобы на ширине 390px и больше помещаться в одну строку под полем.
 */
const fieldErrorTexts: FieldErrorTexts = {
  name: {
    REQUIRED: "Укажите имя",
    NAME_TOO_SHORT: "Минимум 2 символа",
    NAME_TOO_LONG: "Максимум 64 символа",
  },
  email: {
    REQUIRED: "Укажите почту",
    EMAIL_INVALID: "Проверьте формат почты",
    EMAIL_ALREADY_TAKEN: "Эта почта уже зарегистрирована",
  },
  password: {
    REQUIRED: "Укажите пароль",
    PASSWORD_TOO_SHORT: "Минимум 8 символов",
    PASSWORD_TOO_LONG: "Максимум 36 символов",
    PASSWORD_WEAK: "Пароль не соответствует требованиям",
  },
};

export function getFieldErrorText<Field extends RegistrationField>(
  field: Field,
  code: FieldErrorCodes[Field],
): string {
  return fieldErrorTexts[field][code];
}
