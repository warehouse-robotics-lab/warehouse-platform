import { waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  expectNoErrorsShown,
  flushAsync,
  getEmailField,
  getHintButton,
  getLoginLink,
  getNameField,
  getPasswordField,
  getShowPasswordButton,
  getSubmitButton,
  mockViewportWidth,
  renderRegisterForm,
  renderServerRegisterForm,
} from "./register-form.test-utils";

// Тесты фокуса: начальный фокус и порядок перехода клавишей Tab.
// Ширина окна задаётся в каждом тесте: от неё зависит начальный фокус.
//
// Проверяется вручную: видимое кольцо фокуса у каждого элемента.

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Начальный фокус", () => {
  it.each([768, 1440])(
    "Широкий экран %ipx: фокус в поле «Имя», ошибок нет",
    async (width) => {
      mockViewportWidth(width);
      renderRegisterForm();

      await waitFor(() => expect(getNameField()).toHaveFocus());
      expectNoErrorsShown();
    },
  );

  it("Широкий экран после загрузки страницы: фокус в «Имя», как только форма готова", async () => {
    mockViewportWidth(1440);
    const { container, hydrate } = renderServerRegisterForm();

    expect(within(container).getByLabelText("Имя")).toBeDisabled();

    await hydrate();

    await waitFor(() => expect(getNameField()).toHaveFocus());
    expectNoErrorsShown();
  });

  it.each([767, 390])(
    "Узкий экран %ipx: ни одно поле формы не в фокусе",
    async (width) => {
      mockViewportWidth(width);
      renderRegisterForm();

      await flushAsync();

      for (const field of [
        getNameField(),
        getEmailField(),
        getPasswordField(),
      ]) {
        expect(field).not.toHaveFocus();
      }
    },
  );

  it("Пользователь уже перевёл фокус: фокус остаётся на ссылке «Войти»", async () => {
    mockViewportWidth(1440);
    const { container, hydrate } = renderServerRegisterForm();

    within(container).getByRole("link", { name: "Войти" }).focus();
    await hydrate();

    expect(getNameField()).toBeEnabled();
    expect(getLoginLink()).toHaveFocus();
  });

  it("Уход из поля «Имя» после начального фокуса: ошибок нет", async () => {
    mockViewportWidth(1440);
    const { user } = renderRegisterForm();

    await waitFor(() => expect(getNameField()).toHaveFocus());
    await user.tab();
    await flushAsync();

    expectNoErrorsShown();
  });
});

describe("Работа с клавиатуры: порядок перехода", () => {
  it("Tab от поля «Имя» проходит элементы по порядку до ссылки «Войти»", async () => {
    mockViewportWidth(390);
    const { user } = renderRegisterForm();
    const labels = new Map<Element, string>([
      [getNameField(), "Имя"],
      [getEmailField(), "Почта"],
      [getHintButton(), "Требования к паролю"],
      [getPasswordField(), "Пароль"],
      [getShowPasswordButton(), "Показать пароль"],
      [getSubmitButton(), "Создать аккаунт"],
      [getLoginLink(), "Войти"],
    ]);
    const focusedLabel = () => {
      const element = document.activeElement;
      return element
        ? (labels.get(element) ?? `<${element.tagName.toLowerCase()}>`)
        : "нет фокуса";
    };

    await user.click(getNameField());
    const visited = [focusedLabel()];

    for (let step = 1; step < labels.size; step++) {
      await user.tab();
      visited.push(focusedLabel());
    }

    expect(visited).toEqual([
      "Имя",
      "Почта",
      "Требования к паролю",
      "Пароль",
      "Показать пароль",
      "Создать аккаунт",
      "Войти",
    ]);
  });
});
