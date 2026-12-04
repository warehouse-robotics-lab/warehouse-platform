import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { inspect } from "node:util";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, vi, type Mock } from "vitest";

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

/** Спиннер кнопки отправки (`SubmitButton`, design.md, решение 2). */
export const SUBMIT_SPINNER_TEST_ID = "submit-button-spinner";

export type User = ReturnType<typeof userEvent.setup>;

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
 * Форма с управляемым обработчиком. На странице под формой стоит ссылка
 * «Войти», поэтому она добавлена и здесь: без неё нельзя проверить фокус
 * и порядок Tab. Обработчики не подменяются через `props`, поэтому
 * возвращённые `submitRegistration` и `onSuccess` — те, что получила форма.
 */
function createRegisterFormTree(
  props: Pick<RegisterFormProps, "configurationError">,
) {
  const controlledSubmit = createControlledSubmit();
  const onSuccess = vi.fn();

  const tree = (
    <>
      <RegisterForm
        submitRegistration={controlledSubmit.submitRegistration}
        onSuccess={onSuccess}
        {...props}
      />
      <a href="/login">Войти</a>
    </>
  );

  return { tree, controlledSubmit, onSuccess };
}

/** Рисует форму, сразу готовую к работе. */
export function renderRegisterForm(
  props: Pick<RegisterFormProps, "configurationError"> = {},
) {
  const { tree, controlledSubmit, onSuccess } = createRegisterFormTree(props);
  const user = userEvent.setup();
  const view = render(tree);

  return { ...view, ...controlledSubmit, onSuccess, user };
}

/**
 * Вставляет в документ серверную разметку формы: так страница выглядит, пока
 * JavaScript не загружен. `hydrate` подключает к этой разметке клиентский код,
 * как это делает браузер, и форма становится готова к работе.
 */
export function renderServerRegisterForm() {
  const { tree } = createRegisterFormTree({});
  const container = document.createElement("div");

  container.innerHTML = renderToString(tree);
  document.body.append(container);
  onTestFinished(() => container.remove());

  async function hydrate() {
    render(tree, { container, hydrate: true });
    await flushAsync();
  }

  return { container, hydrate };
}

export const getNameField = () => screen.getByLabelText("Имя");
export const getEmailField = () => screen.getByLabelText("Почта");
export const getPasswordField = () =>
  screen.getByLabelText("Пароль", { selector: "input" });
export const getSubmitButton = () =>
  screen.getByRole("button", { name: "Создать аккаунт" });
export const getLoginLink = () => screen.getByRole("link", { name: "Войти" });
export const getHintButton = () =>
  screen.getByRole("button", { name: "Требования к паролю" });
export const getShowPasswordButton = () =>
  screen.getByRole("button", { name: "Показать пароль" });
export const getHidePasswordButton = () =>
  screen.getByRole("button", { name: "Скрыть пароль" });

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

/** Заполняет форму корректными значениями, отправляет и ждёт вызова обработчика. */
export async function submitValidForm(
  user: User,
  submitRegistration: Mock<SubmitRegistration>,
) {
  await fillForm(user);
  await user.click(getSubmitButton());
  await waitFor(() => expect(submitRegistration).toHaveBeenCalled());
}

/** Даёт завершиться асинхронной проверке полей и обновлениям React. */
export async function flushAsync() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Методы консоли, через которые пароль мог бы попасть в журнал браузера. */
const CONSOLE_METHODS = [
  "debug",
  "dir",
  "error",
  "info",
  "log",
  "table",
  "trace",
  "warn",
] as const;

/** Записи хранилища в виде `ключ=значение`. */
function storageEntries(storage: Storage) {
  return Array.from({ length: storage.length }, (_, index) => {
    const key = storage.key(index) ?? "";
    return `${key}=${storage.getItem(key)}`;
  });
}

/**
 * Следит за консолью с момента вызова до конца теста. Возвращённая проверка
 * ищет пароль в выводе консоли, в `localStorage`, `sessionStorage` и cookie.
 * Объекты в выводе консоли разворачиваются целиком, чтобы найти пароль
 * и во вложенных полях.
 */
export function watchPasswordLeaks() {
  const consoleSpies = CONSOLE_METHODS.map((method) =>
    vi.spyOn(console, method),
  );

  onTestFinished(() => {
    for (const spy of consoleSpies) spy.mockRestore();
  });

  return function expectPasswordNotLeaked(password: string) {
    const consoleOutput = consoleSpies
      .flatMap((spy) => spy.mock.calls.flat())
      .map((arg) =>
        typeof arg === "string" ? arg : inspect(arg, { depth: Infinity }),
      )
      .join("\n");

    expect(consoleOutput).not.toContain(password);
    expect(storageEntries(localStorage).join("\n")).not.toContain(password);
    expect(storageEntries(sessionStorage).join("\n")).not.toContain(password);
    expect(document.cookie).not.toContain(password);
  };
}

/**
 * Форма ждёт результата: кнопка заблокирована через `aria-disabled`, но без
 * `disabled`, чтобы оставаться в фокусе; на экране только спиннер, подпись
 * остаётся для вспомогательных технологий; поля только для чтения.
 */
export function expectPending() {
  const button = getSubmitButton();

  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).not.toBeDisabled();
  expect(within(button).getByTestId(SUBMIT_SPINNER_TEST_ID)).toBeVisible();
  expect(within(button).getByText("Создать аккаунт")).toHaveClass("sr-only");

  for (const field of [getNameField(), getEmailField(), getPasswordField()]) {
    expect(field).toHaveAttribute("readonly");
  }
}

/** Форма не ждёт результата: кнопка доступна, спиннера нет, поля редактируются. */
export function expectNotPending() {
  const button = getSubmitButton();

  expect(button).not.toHaveAttribute("aria-busy", "true");
  expect(button).not.toHaveAttribute("aria-disabled", "true");
  expect(button).toBeEnabled();
  expect(within(button).getByText("Создать аккаунт")).not.toHaveClass(
    "sr-only",
  );

  const spinner = within(button).queryByTestId(SUBMIT_SPINNER_TEST_ID);

  if (spinner) {
    expect(spinner).not.toBeVisible();
  }

  for (const field of [getNameField(), getEmailField(), getPasswordField()]) {
    expect(field).not.toHaveAttribute("readonly");
  }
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
