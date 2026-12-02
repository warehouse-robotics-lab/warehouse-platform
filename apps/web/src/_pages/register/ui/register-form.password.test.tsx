import { act, waitFor, within } from "@testing-library/react";
import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  expectFieldError,
  expectNoErrorsShown,
  expectPending,
  fillForm,
  flushAsync,
  getEmailField,
  getHidePasswordButton,
  getHintButton,
  getPasswordField,
  getShowPasswordButton,
  getSubmitButton,
  mockViewportWidth,
  renderRegisterForm,
  renderServerRegisterForm,
  submitValidForm,
  validInput,
  type User,
} from "./register-form.test-utils";

// Тесты пароля: показ и скрытие, подсказка к паролю и защита пароля.
//
// Проверяются вручную: положение подсказки (над подписью, под полем, в низком
// окне) и то, что подсказка остаётся открытой, пока указатель над ней. jsdom
// не считает раскладку, а удержание подсказки зависит от её положения.

/** Пароль из сценариев спецификации. */
const PASSWORD = "Sklad-2026";

/** Части текста подсказки (design.md, решение 6). */
const PASSWORD_REQUIREMENTS = [
  /Пароль должен содержать/,
  /от 8 до 36 символов/,
  /заглавную и строчную буквы/,
  /цифру/,
  /спецсимвол/,
  /пробел не считается/,
];

/**
 * Сколько ждать реакции на наведение. Base UI открывает подсказку, когда
 * указатель задержался на значке (300 мс по умолчанию), остальное — запас.
 */
const HOVER_WAIT_MS = 1000;

beforeEach(() => {
  mockViewportWidth(390);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Открытая подсказка — элемент, на который ссылается `aria-controls` значка. */
function queryOpenHint() {
  const button = getHintButton();
  const popupId = button.getAttribute("aria-controls");

  if (button.getAttribute("aria-expanded") !== "true" || !popupId) {
    return null;
  }

  return document.getElementById(popupId);
}

function expectHintOpen() {
  const hint = queryOpenHint();

  expect(hint).not.toBeNull();
  expect(hint).toBeVisible();

  for (const part of PASSWORD_REQUIREMENTS) {
    expect(hint).toHaveTextContent(part);
  }
}

function expectHintClosed() {
  const button = getHintButton();
  const popupId = button.getAttribute("aria-controls");
  const popup = popupId ? document.getElementById(popupId) : null;

  expect(button).toHaveAttribute("aria-expanded", "false");

  if (popup) {
    expect(popup).not.toBeVisible();
  }
}

function expectPasswordDescribedByRequirements() {
  for (const part of PASSWORD_REQUIREMENTS) {
    expect(getPasswordField()).toHaveAccessibleDescription(part);
  }
}

/** Переводит фокус на значок «ⓘ» клавишей Tab из поля «Почта». */
async function tabToHintButton(user: User) {
  await user.click(getEmailField());
  await user.tab();
  expect(getHintButton()).toHaveFocus();
}

/** Нажатие пальцем на сенсорном экране. */
async function tap(user: User, target: Element) {
  await user.pointer({ keys: "[TouchA]", target });
}

/** Наводит указатель на значок и ждёт, пока подсказка откроется. */
async function hoverHintButton(user: User) {
  await user.hover(getHintButton());
  await waitFor(expectHintOpen, { timeout: HOVER_WAIT_MS });
}

/** Ждёт без действий пользователя, чтобы отложенное открытие успело сработать. */
async function waitForHoverDelay() {
  await act(() => new Promise((resolve) => setTimeout(resolve, HOVER_WAIT_MS)));
}

describe("Показ и скрытие пароля", () => {
  it("Показ пароля: значение видно открытым текстом, кнопка «Скрыть пароль» в фокусе", async () => {
    const { user } = renderRegisterForm();

    await user.type(getPasswordField(), PASSWORD);
    await user.click(getShowPasswordButton());

    expect(getPasswordField()).toHaveAttribute("type", "text");
    expect(getPasswordField()).toHaveValue(PASSWORD);
    expect(getHidePasswordButton()).toHaveFocus();
  });

  it("Скрытие пароля: значение не изменилось, кнопка «Показать пароль» в фокусе", async () => {
    const { user } = renderRegisterForm();

    await user.type(getPasswordField(), PASSWORD);
    await user.click(getShowPasswordButton());
    await user.click(getHidePasswordButton());

    expect(getPasswordField()).toHaveAttribute("type", "password");
    expect(getPasswordField()).toHaveValue(PASSWORD);
    expect(getShowPasswordButton()).toHaveFocus();
  });

  it.each([
    ["Enter", "{Enter}"],
    ["пробел", " "],
  ])("Переключение с клавиатуры: %s", async (_key, keys) => {
    const { user } = renderRegisterForm();

    await user.type(getPasswordField(), PASSWORD);
    await user.tab();
    expect(getShowPasswordButton()).toHaveFocus();

    await user.keyboard(keys);
    expect(getPasswordField()).toHaveAttribute("type", "text");
    expect(getHidePasswordButton()).toHaveFocus();

    await user.keyboard(keys);
    expect(getPasswordField()).toHaveAttribute("type", "password");
    expect(getShowPasswordButton()).toHaveFocus();
    expect(getPasswordField()).toHaveValue(PASSWORD);
  });

  it("Нажатие на кнопку показа не отправляет форму", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await user.click(getShowPasswordButton());
    await flushAsync();

    expectNoErrorsShown();
    expect(submitRegistration).not.toHaveBeenCalled();
  });

  it("Во время ожидания: пароль показывается, форма продолжает ждать", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await user.click(getShowPasswordButton());

    expect(getPasswordField()).toHaveAttribute("type", "text");
    expect(getPasswordField()).toHaveValue(validInput.password);
    expect(getHidePasswordButton()).toHaveFocus();
    expectPending();
    expect(submitRegistration).toHaveBeenCalledTimes(1);
  });
});

describe("Подсказка к паролю", () => {
  it("Значок подсказки: кнопка «Требования к паролю», подсказка закрыта", () => {
    renderRegisterForm();

    expect(getHintButton()).toBeVisible();
    expectHintClosed();
  });

  it("Требования доступны из поля пароля: при закрытой и открытой подсказке", async () => {
    const { user } = renderRegisterForm();

    expectHintClosed();
    expectPasswordDescribedByRequirements();

    await tabToHintButton(user);
    await user.keyboard("{Enter}");
    await waitFor(expectHintOpen);

    expectPasswordDescribedByRequirements();
  });

  it("Ошибка пароля: поле ссылается и на сообщение, и на требования", async () => {
    const { user } = renderRegisterForm();

    await fillForm(user, { password: "" });
    await user.click(getSubmitButton());

    await waitFor(() => expectFieldError(getPasswordField(), "Укажите пароль"));
    expectPasswordDescribedByRequirements();
  });
});

describe("Открытие подсказки к паролю", () => {
  it("Наведение указателя: подсказка открывается", async () => {
    const { user } = renderRegisterForm();

    await hoverHintButton(user);
  });

  it("Нажатие на сенсорном экране: подсказка открывается", async () => {
    const { user } = renderRegisterForm();

    await tap(user, getHintButton());

    await waitFor(expectHintOpen);
  });

  it.each([
    ["Enter", "{Enter}"],
    ["пробел", " "],
  ])("Открытие с клавиатуры: %s", async (_key, keys) => {
    const { user } = renderRegisterForm();

    await tabToHintButton(user);
    expectHintClosed();

    await user.keyboard(keys);

    await waitFor(expectHintOpen);
    expect(getHintButton()).toHaveFocus();
  });

  it("Переход на значок клавишей Tab: подсказка не открывается", async () => {
    const { user } = renderRegisterForm();

    await tabToHintButton(user);
    await flushAsync();

    expectHintClosed();
  });
});

describe("Закрытие подсказки к паролю", () => {
  it("Закрытие по Escape: подсказка закрыта, фокус на значке", async () => {
    const { user } = renderRegisterForm();

    await tabToHintButton(user);
    await user.keyboard("{Enter}");
    await waitFor(expectHintOpen);

    await user.keyboard("{Escape}");

    await waitFor(expectHintClosed);
    expect(getHintButton()).toHaveFocus();
  });

  it.each([
    ["Enter", "{Enter}"],
    ["пробел", " "],
  ])("Повторное нажатие на значке: %s", async (_key, keys) => {
    const { user } = renderRegisterForm();

    await tabToHintButton(user);
    await user.keyboard(keys);
    await waitFor(expectHintOpen);

    await user.keyboard(keys);

    await waitFor(expectHintClosed);
    expect(getHintButton()).toHaveFocus();
  });

  it("Повторное нажатие на значок на сенсорном экране", async () => {
    const { user } = renderRegisterForm();

    await tap(user, getHintButton());
    await waitFor(expectHintOpen);

    await tap(user, getHintButton());

    await waitFor(expectHintClosed);
  });

  it("Указатель уходит со значка: подсказка закрывается", async () => {
    const { user } = renderRegisterForm();

    await hoverHintButton(user);
    await user.unhover(getHintButton());

    await waitFor(expectHintClosed, { timeout: HOVER_WAIT_MS });
  });

  it("Нажатие вне подсказки: подсказка закрывается", async () => {
    const { user } = renderRegisterForm();

    await tap(user, getHintButton());
    await waitFor(expectHintOpen);

    await tap(user, document.body);

    await waitFor(expectHintClosed);
  });
});

describe("Повторное открытие подсказки после Escape", () => {
  it("Escape после открытия наведением: подсказка остаётся закрытой, пока указатель на значке", async () => {
    const { user } = renderRegisterForm();

    await hoverHintButton(user);
    await user.keyboard("{Escape}");
    await waitFor(expectHintClosed);

    const hintButton = getHintButton();
    await user.pointer([
      { target: hintButton, coords: { clientX: 4, clientY: 4 } },
      { target: hintButton, coords: { clientX: 8, clientY: 8 } },
    ]);
    await waitForHoverDelay();

    expectHintClosed();
  });

  it("Возврат указателя на значок: подсказка снова открывается", async () => {
    const { user } = renderRegisterForm();

    await hoverHintButton(user);
    await user.keyboard("{Escape}");
    await waitFor(expectHintClosed);

    await user.unhover(getHintButton());
    await hoverHintButton(user);
  });

  it.each([
    ["нажатие на значок", (user: User) => user.click(getHintButton())],
    ["Enter", (user: User) => user.keyboard("{Enter}")],
    ["пробел", (user: User) => user.keyboard(" ")],
  ])(
    "Открытие после Escape без ухода указателя: %s",
    async (_action, reopen) => {
      const { user } = renderRegisterForm();

      await tabToHintButton(user);
      await hoverHintButton(user);
      await user.keyboard("{Escape}");
      await waitFor(expectHintClosed);

      await reopen(user);

      await waitFor(expectHintOpen);
    },
  );
});

describe("Защита пароля", () => {
  const consoleMethods = [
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

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [
      "успех",
      (view: ReturnType<typeof renderRegisterForm>) =>
        view.resolveSubmit("success"),
    ],
    [
      "почта занята",
      (view: ReturnType<typeof renderRegisterForm>) =>
        view.resolveSubmit("email-taken"),
    ],
    [
      "техническая ошибка",
      (view: ReturnType<typeof renderRegisterForm>) =>
        view.resolveSubmit("technical-error"),
    ],
    [
      "исключение обработчика",
      (view: ReturnType<typeof renderRegisterForm>) => view.rejectSubmit(),
    ],
  ])(
    "После отправки (%s): пароля нет в адресе, консоли, хранилищах и cookie",
    async (_result, settle) => {
      const consoleSpies = consoleMethods.map((method) =>
        vi.spyOn(console, method),
      );
      const initialHref = window.location.href;
      const view = renderRegisterForm();

      await fillForm(view.user, { password: PASSWORD });
      await view.user.click(getSubmitButton());
      await waitFor(() =>
        expect(view.submitRegistration).toHaveBeenCalledTimes(1),
      );
      await settle(view);
      await flushAsync();

      // Адрес не изменился: обычной отправки формы с полями в адресе не было.
      expect(window.location.href).toBe(initialHref);
      expect(storageEntries(localStorage).join("\n")).not.toContain(PASSWORD);
      expect(storageEntries(sessionStorage).join("\n")).not.toContain(PASSWORD);
      expect(document.cookie).not.toContain(PASSWORD);

      const consoleOutput = consoleSpies
        .flatMap((spy) => spy.mock.calls.flat())
        .map((arg) =>
          typeof arg === "string" ? arg : inspect(arg, { depth: Infinity }),
        )
        .join("\n");
      expect(consoleOutput).not.toContain(PASSWORD);
    },
  );

  it("До готовности формы: поля и кнопка «Создать аккаунт» недоступны", async () => {
    const { container, hydrate } = renderServerRegisterForm();
    const page = within(container);
    const controls = () => [
      page.getByLabelText("Имя"),
      page.getByLabelText("Почта"),
      page.getByLabelText("Пароль", { selector: "input" }),
      page.getByRole("button", { name: "Создать аккаунт" }),
    ];

    for (const control of controls()) {
      expect(control).toBeDisabled();
    }

    await hydrate();

    for (const control of controls()) {
      expect(control).toBeEnabled();
    }
  });
});
