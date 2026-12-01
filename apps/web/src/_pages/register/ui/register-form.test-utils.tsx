import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";

import type {
  RegistrationData,
  RegistrationResult,
  SubmitRegistration,
} from "../api/mock-submit-registration";
import { RegisterForm, type RegisterFormProps } from "./register-form";

// Общие помощники тестов формы регистрации.

export const validInput: RegistrationData = {
  name: "Анна",
  email: "anna@example.com",
  password: "Ab1!efgh",
};

export const TECHNICAL_ERROR_TEXT =
  "Не удалось создать аккаунт. Попробуйте ещё раз.";

export const CONFIGURATION_ERROR_TEXT =
  "Ошибка настройки тестового обработчика. Проверьте настройки разработки.";

// design.md, решение 6.
export const FIELD_ERROR_TEXTS = [
  "Укажите имя",
  "Минимум 2 символа",
  "Максимум 64 символа",
  "Укажите почту",
  "Проверьте формат почты",
  "Эта почта уже зарегистрирована",
  "Укажите пароль",
  "Минимум 8 символов",
  "Максимум 36 символов",
  "Пароль не соответствует требованиям",
];

type User = ReturnType<typeof userEvent.setup>;

/**
 * Подменяет `matchMedia`: запросы `min-width` и `max-width` в px или rem
 * считаются для заданной ширины окна. В jsdom своего `matchMedia` нет.
 */
export function mockViewportWidth(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const match = /\((min|max)-width:\s*([\d.]+)(px|rem)\)/.exec(query);
    let matches = false;

    if (match) {
      const limit = Number(match[2]) * (match[3] === "rem" ? 16 : 1);
      matches = match[1] === "min" ? width >= limit : width <= limit;
    }

    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  });
}

/**
 * Тестовый обработчик, которым управляет тест: каждый вызов ждёт, пока тест
 * не завершит его через `resolveSubmit` или `rejectSubmit`. Так состояние
 * ожидания проверяется без таймеров.
 */
export function createControlledSubmit() {
  const pendingCalls: Array<{
    resolve: (result: RegistrationResult) => void;
    reject: (error: unknown) => void;
  }> = [];

  const submitRegistration = vi.fn<SubmitRegistration>(
    () =>
      new Promise<RegistrationResult>((resolve, reject) => {
        pendingCalls.push({ resolve, reject });
      }),
  );

  async function settleNextCall(
    settle: (call: (typeof pendingCalls)[number]) => void,
  ) {
    const call = pendingCalls.shift();

    if (!call) {
      throw new Error(
        "Нет вызова тестового обработчика, который ждёт результата",
      );
    }

    await act(async () => {
      settle(call);
    });
  }

  return {
    submitRegistration,
    resolveSubmit: (result: RegistrationResult) =>
      settleNextCall((call) => call.resolve(result)),
    rejectSubmit: (error: unknown = new Error("Сбой обработчика")) =>
      settleNextCall((call) => call.reject(error)),
  };
}

/**
 * Рисует форму с управляемым обработчиком. На странице под формой стоит
 * ссылка «Войти», поэтому она добавлена и здесь: без неё нельзя проверить
 * фокус и порядок Tab.
 */
export function renderRegisterForm(props: Partial<RegisterFormProps> = {}) {
  const controlledSubmit = createControlledSubmit();
  const onSuccess = vi.fn();
  const user = userEvent.setup();

  const view = render(
    <>
      <RegisterForm
        submitRegistration={controlledSubmit.submitRegistration}
        onSuccess={onSuccess}
        {...props}
      />
      <a href="/login">Войти</a>
    </>,
  );

  return { ...view, ...controlledSubmit, onSuccess, user };
}

export const getNameField = () => screen.getByLabelText("Имя");
export const getEmailField = () => screen.getByLabelText("Почта");
export const getPasswordField = () =>
  screen.getByLabelText("Пароль", { selector: "input" });
export const getSubmitButton = () =>
  screen.getByRole("button", { name: "Создать аккаунт" });
export const getLoginLink = () => screen.getByRole("link", { name: "Войти" });

export function getForm() {
  const form = getNameField().closest("form");

  if (!form) {
    throw new Error("Поле «Имя» должно быть внутри <form>");
  }

  return form;
}

/** Вводит значения в поля. Не указанные значения берутся из `validInput`. */
export async function fillForm(
  user: User,
  values: Partial<RegistrationData> = {},
) {
  const { name, email, password } = { ...validInput, ...values };

  if (name) await user.type(getNameField(), name);
  if (email) await user.type(getEmailField(), email);
  if (password) await user.type(getPasswordField(), password);
}

/** Регулярное выражение, которое ищет текст как есть, без спецсимволов. */
export function textPattern(text: string) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

export function expectFieldError(field: HTMLElement, message: string) {
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(textPattern(message));
}

export function expectNoFieldError(field: HTMLElement) {
  expect(field).not.toHaveAttribute("aria-invalid", "true");

  for (const text of FIELD_ERROR_TEXTS) {
    expect(field).not.toHaveAccessibleDescription(textPattern(text));
  }
}

/** Ни под полями, ни в области общей ошибки сообщений нет. */
export function expectNoErrorsShown() {
  for (const text of [...FIELD_ERROR_TEXTS, TECHNICAL_ERROR_TEXT]) {
    expect(screen.queryByText(text)).not.toBeInTheDocument();
  }

  for (const field of [getNameField(), getEmailField(), getPasswordField()]) {
    expect(field).not.toHaveAttribute("aria-invalid", "true");
  }
}
