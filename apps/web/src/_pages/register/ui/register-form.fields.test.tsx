import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RegistrationData } from "../api/mock-submit-registration";
import {
  expectFieldError,
  expectNoErrorsShown,
  expectNoFieldError,
  fillForm,
  getEmailField,
  getForm,
  getNameField,
  getPasswordField,
  getSubmitButton,
  mockViewportWidth,
  renderRegisterForm,
  textPattern,
} from "./register-form.test-utils";

// Тесты полей формы: состав, проверка, тексты ошибок, связи aria-*
// и данные, которые получает обработчик.

const fieldGetters = {
  name: getNameField,
  email: getEmailField,
  password: getPasswordField,
};

beforeEach(() => {
  mockViewportWidth(390);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Состав формы", () => {
  it("Поля и кнопка: «Имя», «Почта», «Пароль» по порядку, других полей нет", () => {
    renderRegisterForm();

    const controls = Array.from(
      getForm().querySelectorAll("input, select, textarea"),
    );

    expect(controls).toEqual([
      getNameField(),
      getEmailField(),
      getPasswordField(),
    ]);
    expect(getSubmitButton()).toBeInTheDocument();
    expectNoErrorsShown();
  });

  it("Подсказки автозаполнения и типы полей", () => {
    renderRegisterForm();

    expect(getNameField()).toHaveAttribute("autocomplete", "name");
    expect(getEmailField()).toHaveAttribute("type", "email");
    expect(getEmailField()).toHaveAttribute("autocomplete", "username");
    expect(getPasswordField()).toHaveAttribute("type", "password");
    expect(getPasswordField()).toHaveAttribute("autocomplete", "new-password");
  });
});

describe("Проверка до и после первой отправки", () => {
  it("Ввод до первой отправки: ошибки не показываются", async () => {
    const { user } = renderRegisterForm();

    await user.type(getNameField(), "Я");
    await user.tab();

    expectNoErrorsShown();
  });

  it("Отправка пустой формы: сообщения об обязательности, обработчик не вызывается", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await user.click(getSubmitButton());

    await waitFor(() => expectFieldError(getNameField(), "Укажите имя"));
    expectFieldError(getEmailField(), "Укажите почту");
    expectFieldError(getPasswordField(), "Укажите пароль");
    expect(submitRegistration).not.toHaveBeenCalled();
  });

  it("Исправление поля: ошибка исчезает без повторной отправки", async () => {
    const { user } = renderRegisterForm();

    await user.click(getSubmitButton());
    await waitFor(() => expectFieldError(getEmailField(), "Укажите почту"));

    await user.type(getEmailField(), "user@example.com");

    await waitFor(() => expectNoFieldError(getEmailField()));
    expectFieldError(getNameField(), "Укажите имя");
  });

  it("Корректное поле стало некорректным: ошибка появляется без повторной отправки", async () => {
    const { user } = renderRegisterForm();

    await user.type(getNameField(), "Анна");
    await user.click(getSubmitButton());
    await waitFor(() => expectFieldError(getEmailField(), "Укажите почту"));
    expectNoFieldError(getNameField());

    await user.type(getNameField(), "{Backspace}{Backspace}{Backspace}");

    await waitFor(() => expectFieldError(getNameField(), "Минимум 2 символа"));
  });
});

describe("Тексты ошибок полей", () => {
  it.each<{
    case: string;
    values: Partial<RegistrationData>;
    field: keyof typeof fieldGetters;
    text: string;
  }>([
    {
      case: "имя из пробелов",
      values: { name: "   " },
      field: "name",
      text: "Укажите имя",
    },
    {
      case: "имя из одного символа",
      values: { name: "  Я  " },
      field: "name",
      text: "Минимум 2 символа",
    },
    {
      case: "имя из 65 символов",
      values: { name: "а".repeat(65) },
      field: "name",
      text: "Максимум 64 символа",
    },
    {
      case: "почта из пробелов",
      values: { email: "   " },
      field: "email",
      text: "Укажите почту",
    },
    {
      case: "почта без @",
      values: { email: "userexample.com" },
      field: "email",
      text: "Проверьте формат почты",
    },
    {
      case: "пароль из 7 символов",
      values: { password: "Ab1!efg" },
      field: "password",
      text: "Минимум 8 символов",
    },
    {
      case: "пароль без цифры",
      values: { password: "Abcdefg!" },
      field: "password",
      text: "Пароль не соответствует требованиям",
    },
  ])("$case → «$text»", async ({ values, field, text }) => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user, values);
    await user.click(getSubmitButton());

    await waitFor(() => expectFieldError(fieldGetters[field](), text));

    for (const [otherField, getField] of Object.entries(fieldGetters)) {
      if (otherField !== field) expectNoFieldError(getField());
    }
    expect(submitRegistration).not.toHaveBeenCalled();
  });
});

describe("Одно сообщение на поле", () => {
  it("Короткий и слабый пароль: только «Минимум 8 символов»", async () => {
    const { user } = renderRegisterForm();

    await fillForm(user, { password: "abc" });
    await user.click(getSubmitButton());

    await waitFor(() =>
      expectFieldError(getPasswordField(), "Минимум 8 символов"),
    );
    expect(getPasswordField()).not.toHaveAccessibleDescription(
      textPattern("Пароль не соответствует требованиям"),
    );
  });
});

describe("Длина пароля", () => {
  it("Пароль длиннее максимума: поле хранит все 40 символов", async () => {
    const { user } = renderRegisterForm();
    const password = `Ab1!${"e".repeat(36)}`;

    await fillForm(user, { password });

    expect(getPasswordField()).toHaveValue(password);
    expect(getPasswordField()).not.toHaveAttribute("maxlength");

    await user.click(getSubmitButton());

    await waitFor(() =>
      expectFieldError(getPasswordField(), "Максимум 36 символов"),
    );
    expect(getPasswordField()).toHaveValue(password);
  });
});

describe("Доступность ошибок полей", () => {
  it("Поле содержит ошибку: aria-invalid, ссылка на сообщение, значок не озвучивается", async () => {
    const { user } = renderRegisterForm();

    await user.click(getSubmitButton());

    await waitFor(() =>
      expect(getNameField()).toHaveAttribute("aria-invalid", "true"),
    );
    // Точное совпадение: значок «!» не добавляет к описанию своего текста.
    expect(getNameField()).toHaveAccessibleDescription("Укажите имя");
    expect(screen.getByText("Укажите имя")).toBeVisible();
  });

  it("Ошибка исправлена: признак невалидности и ссылка на сообщение сняты", async () => {
    const { user } = renderRegisterForm();

    await user.click(getSubmitButton());
    await waitFor(() => expectFieldError(getNameField(), "Укажите имя"));

    await user.type(getNameField(), "Анна");

    await waitFor(() =>
      expect(getNameField()).not.toHaveAttribute("aria-invalid", "true"),
    );
    expect(screen.queryByText("Укажите имя")).not.toBeInTheDocument();
    expect(getNameField()).not.toHaveAttribute("aria-describedby");
  });
});

describe("Данные для обработчика", () => {
  it("обработчик получает нормализованные имя и почту и исходный пароль", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user, {
      name: "  Анна  Смирнова  ",
      email: "  Anna@Example.COM  ",
      password: "  Ab1!def  ",
    });
    await user.click(getSubmitButton());

    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(1));
    expect(submitRegistration).toHaveBeenCalledWith({
      name: "Анна  Смирнова",
      email: "anna@example.com",
      password: "  Ab1!def  ",
    });
  });
});

describe("Работа с клавиатуры", () => {
  it.each([
    ["Имя", getNameField],
    ["Почта", getEmailField],
    ["Пароль", getPasswordField],
  ])("Отправка клавишей Enter из поля «%s»", async (_label, getField) => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user);
    await user.click(getField());
    await user.keyboard("{Enter}");

    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(1));
  });
});
