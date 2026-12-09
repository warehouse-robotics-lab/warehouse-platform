import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import {
  CONFIGURATION_ERROR_TEXT,
  TECHNICAL_ERROR_TEXT,
  expectFieldError,
  expectNoFieldError,
  expectNotPending,
  expectPending,
  fillForm,
  flushAsync,
  getEmailField,
  getForm,
  getLoginLink,
  getNameField,
  getPasswordField,
  getSubmitButton,
  mockViewportWidth,
  renderRegisterForm,
  submitValidForm,
  validInput,
} from "./register-form.test-utils";

// Тесты отправки: ожидание, повторная отправка, фокус, результаты обработчика,
// уход со страницы и ошибка настройки.

beforeEach(() => {
  mockViewportWidth(390);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Отправляет корректную форму и завершает вызов технической ошибкой. */
async function showTechnicalError(view: ReturnType<typeof renderRegisterForm>) {
  await submitValidForm(view.user, view.submitRegistration);
  await view.resolveSubmit("technical-error");
  expect(await screen.findByText(TECHNICAL_ERROR_TEXT)).toBeVisible();
}

/** Скрытая область, через которую объявляется занятая почта. */
function getEmailTakenStatus() {
  return screen.getByRole("status");
}

/**
 * Записывает, что поле сообщает о себе в момент каждого события `focus`:
 * программа экранного доступа читает поле именно тогда (замечание
 * Tatyana0212-sts в ревью реализации). Описание собирается по ссылкам
 * `aria-describedby` на момент события, а не после обновления формы.
 * Текст области объявления записывается, чтобы проверить порядок:
 * сначала фокус, затем объявление.
 */
function recordFocusEvents(field: HTMLElement) {
  const records: Array<{
    invalid: string | null;
    description: string;
    announcement: string;
  }> = [];

  function record() {
    const ids = field.getAttribute("aria-describedby")?.split(/\s+/) ?? [];

    records.push({
      invalid: field.getAttribute("aria-invalid"),
      description: ids
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" "),
      announcement: getEmailTakenStatus().textContent,
    });
  }

  field.addEventListener("focus", record);
  onTestFinished(() => field.removeEventListener("focus", record));

  return records;
}

/**
 * Событие фокуса, при котором сообщение о занятой почте уже связано с полем,
 * а в области объявления ещё пусто.
 */
const FOCUS_WITH_EMAIL_TAKEN = {
  invalid: "true",
  description: expect.stringContaining("Эта почта уже зарегистрирована"),
  announcement: "",
};

describe("Ожидание результата отправки", () => {
  it("Отправка корректной формы: обработчик вызван один раз, форма ждёт", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);

    expect(submitRegistration).toHaveBeenCalledTimes(1);
    expectPending();
    expect(getNameField()).toHaveValue(validInput.name);
    expect(getEmailField()).toHaveValue(validInput.email);
    expect(getPasswordField()).toHaveValue(validInput.password);
  });

  it("Изменение полей во время ожидания: значения не меняются", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await user.type(getNameField(), "X");
    await user.type(getEmailField(), "X");
    await user.type(getPasswordField(), "X");

    expect(getNameField()).toHaveValue(validInput.name);
    expect(getEmailField()).toHaveValue(validInput.email);
    expect(getPasswordField()).toHaveValue(validInput.password);
  });
});

describe("Начало ожидания", () => {
  it("Отправка с ошибками полей: спиннера нет ни во время проверки, ни после", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user, { email: "userexample.com" });
    // Синхронное нажатие: проверка сразу после него видит состояние
    // до завершения асинхронной проверки полей.
    fireEvent.click(getSubmitButton());
    expectNotPending();

    await waitFor(() =>
      expectFieldError(getEmailField(), "Проверьте формат почты"),
    );
    expectNotPending();
    expect(submitRegistration).not.toHaveBeenCalled();
  });

  it("Отправка при ошибке настройки: спиннера нет, поля редактируются", async () => {
    const { user, submitRegistration } = renderRegisterForm({
      configurationError: CONFIGURATION_ERROR_TEXT,
    });

    await fillForm(user);
    fireEvent.click(getSubmitButton());
    expectNotPending();

    await flushAsync();
    expectNotPending();
    expect(submitRegistration).not.toHaveBeenCalled();
  });
});

describe("Защита от повторной отправки", () => {
  it("Повторная отправка во время ожидания кнопкой и клавишей Enter", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await user.click(getSubmitButton());
    await user.click(getPasswordField());
    await user.keyboard("{Enter}");
    await flushAsync();

    expect(submitRegistration).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "двойное нажатие на кнопку",
      () => {
        getSubmitButton().click();
        getSubmitButton().click();
      },
    ],
    [
      "два Enter подряд",
      () => {
        getForm().requestSubmit();
        getForm().requestSubmit();
      },
    ],
  ])("Две отправки до обновления экрана: %s", async (_case, submitTwice) => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user);
    // Обе отправки в одном `act`: React не успевает обновить экран между ними.
    act(submitTwice);

    await waitFor(() => expect(submitRegistration).toHaveBeenCalled());
    await flushAsync();
    expect(submitRegistration).toHaveBeenCalledTimes(1);
  });
});

describe("Фокус во время ожидания", () => {
  it.each([
    ["Enter", "{Enter}"],
    ["пробел", " "],
  ])(
    "Отправка кнопкой с клавиатуры (%s): фокус остаётся на кнопке",
    async (_key, keys) => {
      const { user, submitRegistration } = renderRegisterForm();

      await fillForm(user);
      act(() => getSubmitButton().focus());
      await user.keyboard(keys);
      await waitFor(() => expect(submitRegistration).toHaveBeenCalled());

      expect(getSubmitButton()).toHaveFocus();
      expectPending();
    },
  );

  it("Отправка клавишей Enter из поля: фокус остаётся в поле «Пароль»", async () => {
    const { user, submitRegistration } = renderRegisterForm();

    await fillForm(user);
    await user.click(getPasswordField());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalled());

    expect(getPasswordField()).toHaveFocus();
    expectPending();
  });
});

describe("Завершение ожидания после ошибки", () => {
  it.each([
    ["почта уже зарегистрирована", "email-taken"],
    ["техническая ошибка", "technical-error"],
    ["исключение обработчика", "exception"],
  ] as const)("Ожидание завершено: %s", async (_case, outcome) => {
    const view = renderRegisterForm();

    await submitValidForm(view.user, view.submitRegistration);

    if (outcome === "exception") {
      await view.rejectSubmit();
    } else {
      await view.resolveSubmit(outcome);
    }

    expectNotPending();
  });
});

describe("Фокус после ошибки отправки", () => {
  it("Повтор с кнопки после технической ошибки: фокус на кнопке, Enter снова отправляет", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await fillForm(user);
    act(() => getSubmitButton().focus());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(1));

    await resolveSubmit("technical-error");

    expect(getSubmitButton()).toHaveFocus();

    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(2));
  });

  it("Повтор из поля после технической ошибки: фокус в поле «Пароль»", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await fillForm(user);
    await user.click(getPasswordField());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalled());

    await resolveSubmit("technical-error");

    expect(getPasswordField()).toHaveFocus();
  });

  it.each([["техническая ошибка"], ["исключение обработчика"]])(
    "Уход клавишей Tab во время ожидания: фокус остаётся на ссылке «Войти» (%s)",
    async (outcome) => {
      const view = renderRegisterForm();

      await fillForm(view.user);
      act(() => getSubmitButton().focus());
      await view.user.keyboard("{Enter}");
      await waitFor(() => expect(view.submitRegistration).toHaveBeenCalled());
      await view.user.tab();
      expect(getLoginLink()).toHaveFocus();

      if (outcome === "исключение обработчика") {
        await view.rejectSubmit();
      } else {
        await view.resolveSubmit("technical-error");
      }

      expect(getLoginLink()).toHaveFocus();
    },
  );
});

describe("Почта уже зарегистрирована", () => {
  it("Почта занята: сообщение под почтой, фокус в поле почты, общей ошибки нет", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await resolveSubmit("email-taken");

    expectFieldError(getEmailField(), "Эта почта уже зарегистрирована");
    expect(getEmailField()).toHaveFocus();
    expect(screen.queryByText(TECHNICAL_ERROR_TEXT)).not.toBeInTheDocument();
  });

  it("Уход клавишей Tab до результата: фокус всё равно переходит в поле почты", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await fillForm(user);
    act(() => getSubmitButton().focus());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalled());
    await user.tab();
    expect(getLoginLink()).toHaveFocus();

    await resolveSubmit("email-taken");

    expectFieldError(getEmailField(), "Эта почта уже зарегистрирована");
    expect(getEmailField()).toHaveFocus();
  });

  it("Переход фокуса в поле почты: сообщение уже связано с полем, затем объявляется", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    const focusEvents = recordFocusEvents(getEmailField());

    await resolveSubmit("email-taken");

    expect(getEmailField()).toHaveFocus();
    expect(focusEvents).toEqual([FOCUS_WITH_EMAIL_TAKEN]);
    expect(getEmailTakenStatus()).toHaveTextContent(
      "Эта почта уже зарегистрирована",
    );
  });

  it("Отправка клавишей Enter из поля «Почта»: сообщение объявляется, хотя фокус уже в поле", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await fillForm(user);
    await user.click(getEmailField());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(submitRegistration).toHaveBeenCalled());
    expect(getEmailField()).toHaveFocus();

    await resolveSubmit("email-taken");

    // Фокус уже был в поле, нового события `focus` нет, и поле не будет
    // прочитано заново (замечание StasKobles в ревью реализации). Сообщение
    // звучит через область объявления.
    expectFieldError(getEmailField(), "Эта почта уже зарегистрирована");
    expect(getEmailField()).toHaveFocus();
    expect(getEmailTakenStatus()).toHaveTextContent(
      "Эта почта уже зарегистрирована",
    );
  });

  it("Область объявления: есть до ответа, очищается при новой отправке и изменении почты", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    expect(getEmailTakenStatus()).toBeEmptyDOMElement();

    await submitValidForm(user, submitRegistration);
    await resolveSubmit("email-taken");
    expect(getEmailTakenStatus()).toHaveTextContent(
      "Эта почта уже зарегистрирована",
    );

    // Повторная отправка: пока форма ждёт, область пуста, и тот же ответ
    // объявляется снова.
    await user.click(getSubmitButton());
    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(2));
    expect(getEmailTakenStatus()).toBeEmptyDOMElement();
    const focusEvents = recordFocusEvents(getEmailField());
    await resolveSubmit("email-taken");
    expect(focusEvents).toEqual([FOCUS_WITH_EMAIL_TAKEN]);
    expect(getEmailTakenStatus()).toHaveTextContent(
      "Эта почта уже зарегистрирована",
    );

    // Почта изменена, сообщение под полем исчезло: в области его тоже нет.
    await user.type(getEmailField(), "m");
    await waitFor(() => expectNoFieldError(getEmailField()));
    expect(getEmailTakenStatus()).toBeEmptyDOMElement();
  });

  it("Изменение почты после ошибки: сообщение исчезает, дальше действуют обычные правила", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await resolveSubmit("email-taken");
    expectFieldError(getEmailField(), "Эта почта уже зарегистрирована");

    await user.clear(getEmailField());
    await user.type(getEmailField(), "new-user@example.com");
    await waitFor(() => expectNoFieldError(getEmailField()));

    await user.clear(getEmailField());
    await waitFor(() => expectFieldError(getEmailField(), "Укажите почту"));
  });

  it("Повторная отправка той же почты: обработчик вызывается снова", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await resolveSubmit("email-taken");

    await user.click(getSubmitButton());

    await waitFor(() => expect(submitRegistration).toHaveBeenCalledTimes(2));
  });
});

describe("Общая ошибка отправки", () => {
  it.each([["техническая ошибка"], ["исключение обработчика"]])(
    "%s: сообщение перед кнопкой в области aria-live, которая есть до ответа, фокус не перемещается",
    async (outcome) => {
      const view = renderRegisterForm();

      await submitValidForm(view.user, view.submitRegistration);
      expect(getSubmitButton()).toHaveFocus();

      // Экранный диктор объявляет изменения только в области, которая уже
      // была на странице. Поэтому пустая область есть до ответа, и сообщение
      // появляется в ней же.
      const liveRegion = getForm().querySelector('[aria-live="polite"]');
      expect(liveRegion).toBeInTheDocument();
      expect(liveRegion?.textContent).toBe("");

      if (outcome === "исключение обработчика") {
        await view.rejectSubmit();
      } else {
        await view.resolveSubmit("technical-error");
      }

      const message = screen.getByText(TECHNICAL_ERROR_TEXT);
      expect(message).toBeVisible();
      expect(message.closest('[aria-live="polite"]')).toBe(liveRegion);
      expect(
        message.compareDocumentPosition(getSubmitButton()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(getSubmitButton()).toHaveFocus();
    },
  );
});

describe("Сохранение общей ошибки", () => {
  it("Редактирование после общей ошибки: сообщение остаётся", async () => {
    const view = renderRegisterForm();

    await showTechnicalError(view);
    await view.user.type(getNameField(), "а");
    await flushAsync();

    expect(screen.getByText(TECHNICAL_ERROR_TEXT)).toBeVisible();
  });

  it("Невалидная отправка после общей ошибки: сообщение остаётся, обработчик не вызывается", async () => {
    const view = renderRegisterForm();

    await showTechnicalError(view);
    await view.user.clear(getPasswordField());
    await view.user.click(getSubmitButton());

    await waitFor(() => expectFieldError(getPasswordField(), "Укажите пароль"));
    expect(screen.getByText(TECHNICAL_ERROR_TEXT)).toBeVisible();
    expect(view.submitRegistration).toHaveBeenCalledTimes(1);
  });

  it("Повторная корректная отправка: сообщение исчезает, форма ждёт", async () => {
    const view = renderRegisterForm();

    await showTechnicalError(view);
    await view.user.click(getSubmitButton());

    await waitFor(() =>
      expect(view.submitRegistration).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByText(TECHNICAL_ERROR_TEXT)).not.toBeInTheDocument();
    expectPending();
  });
});

describe("Успешная регистрация", () => {
  it("Переход в кабинет: обработчик успеха вызывается один раз без аргументов", async () => {
    const { user, submitRegistration, resolveSubmit, onSuccess } =
      renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    expect(onSuccess).not.toHaveBeenCalled();

    await resolveSubmit("success");

    expect(onSuccess.mock.calls).toEqual([[]]);
  });

  it("Ожидание до перехода: форма остаётся в ожидании, повторная отправка не вызывает обработчик", async () => {
    const { user, submitRegistration, resolveSubmit } = renderRegisterForm();

    await submitValidForm(user, submitRegistration);
    await resolveSubmit("success");

    expectPending();

    await user.click(getSubmitButton());
    await user.click(getPasswordField());
    await user.keyboard("{Enter}");
    await flushAsync();

    expect(submitRegistration).toHaveBeenCalledTimes(1);
  });
});

describe("Уход со страницы до результата", () => {
  it.each([
    ["успех", "success"],
    ["почта уже зарегистрирована", "email-taken"],
    ["техническая ошибка", "technical-error"],
    ["исключение обработчика", "exception"],
  ] as const)(
    "результат после ухода не обрабатывается: %s",
    async (_case, outcome) => {
      const view = renderRegisterForm();

      await submitValidForm(view.user, view.submitRegistration);
      view.unmount();

      if (outcome === "exception") {
        await view.rejectSubmit();
      } else {
        await view.resolveSubmit(outcome);
      }
      await flushAsync();

      expect(view.onSuccess).not.toHaveBeenCalled();
    },
  );
});

describe("Ошибки настройки тестового обработчика", () => {
  it("ошибка настройки видна в области общей ошибки с открытия формы", () => {
    renderRegisterForm({ configurationError: CONFIGURATION_ERROR_TEXT });

    const message = screen.getByText(CONFIGURATION_ERROR_TEXT);
    expect(message).toBeVisible();
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument();
  });

  it("Неизвестный результат: корректная отправка не вызывает обработчик и успех", async () => {
    const { user, submitRegistration, onSuccess } = renderRegisterForm({
      configurationError: CONFIGURATION_ERROR_TEXT,
    });

    await fillForm(user);
    await user.click(getSubmitButton());
    await flushAsync();

    expect(submitRegistration).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByText(CONFIGURATION_ERROR_TEXT)).toBeVisible();
  });

  it("Проверка полей при ошибке настройки: сообщения об обязательности, ошибка настройки видна", async () => {
    const { user } = renderRegisterForm({
      configurationError: CONFIGURATION_ERROR_TEXT,
    });

    await user.click(getSubmitButton());

    await waitFor(() => expectFieldError(getNameField(), "Укажите имя"));
    expectFieldError(getEmailField(), "Укажите почту");
    expectFieldError(getPasswordField(), "Укажите пароль");
    expect(screen.getByText(CONFIGURATION_ERROR_TEXT)).toBeVisible();
  });
});
