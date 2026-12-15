import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createMockSubmitRegistration,
  type RegistrationData,
  type SubmitRegistration,
} from "../api/mock-submit-registration";
import {
  CONFIGURATION_ERROR_TEXT,
  TECHNICAL_ERROR_TEXT,
  createControlledSubmit,
  expectFieldError,
  expectNoErrorsShown,
  expectNotPending,
  expectPending,
  fillForm,
  flushAsync,
  getEmailField,
  getLoginLink,
  getNameField,
  getPasswordField,
  getSubmitButton,
  mockViewportWidth,
  watchPasswordLeaks,
} from "./register-form.test-utils";
import { RegisterPage } from "./register-page";

// Тесты страницы: шапка и заголовок, ссылка «Войти», выбор тестового
// обработчика по настройкам, переход в кабинет после успеха и защита пароля
// с настоящим тестовым обработчиком.
//
// Проверяются вручную: открытие `/register` вне каркаса кабинета, переход
// по «Войти» мышью и клавишей Enter, «Назад» после регистрации. jsdom
// не переходит по ссылкам и не ведёт историю браузера.

const router = vi.hoisted(() => ({
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

/**
 * Обработчик, который страница получит вместо тестового обработчика
 * с таймером. Задаётся только там, где важен момент результата: тест сам
 * завершает вызов. Остальные тесты работают с настоящим тестовым
 * обработчиком, потому что проверяют, как страница читает настройки.
 * Вызовы `createMockSubmitRegistration` записываются в любом случае:
 * по ним видно, какие настройки страница передала обработчику.
 */
const submitOverride = vi.hoisted(() => ({
  current: undefined as SubmitRegistration | undefined,
}));

vi.mock(import("../api/mock-submit-registration"), async (importOriginal) => {
  const original = await importOriginal();

  return {
    ...original,
    createMockSubmitRegistration: vi.fn(
      (...args: Parameters<typeof original.createMockSubmitRegistration>) =>
        submitOverride.current ??
        original.createMockSubmitRegistration(...args),
    ),
  };
});

/**
 * Задаёт настройки тестового обработчика. Не указанная настройка удаляется,
 * чтобы на тест не влияли переменные окружения разработчика.
 */
function stubMockSettings(settings: { result?: string; delayMs?: string }) {
  vi.stubEnv("NEXT_PUBLIC_REGISTRATION_MOCK_RESULT", settings.result);
  vi.stubEnv("NEXT_PUBLIC_REGISTRATION_MOCK_DELAY_MS", settings.delayMs);
}

function renderRegisterPage() {
  const user = userEvent.setup();
  return { ...render(<RegisterPage />), user };
}

/**
 * Отправляет корректную форму с результатом из настроек. Задержка 0 тоже
 * проверяет настройки: с задержкой по умолчанию (1500 мс) результат пришёл бы
 * позже, чем его ждёт `waitFor` (1000 мс).
 */
async function submitWithMockResult(
  result: string,
  values: Partial<RegistrationData> = {},
) {
  stubMockSettings({ result, delayMs: "0" });
  const view = renderRegisterPage();

  await fillForm(view.user, values);
  await view.user.click(getSubmitButton());

  return view;
}

beforeEach(() => {
  mockViewportWidth(390);
});

afterEach(() => {
  submitOverride.current = undefined;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Страница регистрации", () => {
  it("Открытие по адресу: шапка, заголовок первого уровня «Регистрация», форма, навигации кабинета нет", () => {
    stubMockSettings({});
    renderRegisterPage();

    expect(
      within(screen.getByRole("banner")).getByText("Warehouse Platform"),
    ).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toEqual([
      screen.getByRole("heading", { level: 1, name: "Регистрация" }),
    ]);
    expect(getNameField()).toBeVisible();
    expect(getEmailField()).toBeVisible();
    expect(getPasswordField()).toBeVisible();
    expect(getSubmitButton()).toBeVisible();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expectNoErrorsShown();
  });

  it("Обновление страницы: форма снова пустая и без сообщений об ошибках", async () => {
    stubMockSettings({});
    const { user, unmount } = renderRegisterPage();

    await user.type(getNameField(), "Я");
    await user.click(getSubmitButton());
    await waitFor(() => expectFieldError(getNameField(), "Минимум 2 символа"));

    unmount();
    renderRegisterPage();

    expectNoErrorsShown();
    expect(getNameField()).toHaveValue("");
  });
});

describe("Переход ко входу", () => {
  it("Строка «Уже есть аккаунт? Войти» под кнопкой: ссылка только «Войти», ведёт на /login", () => {
    stubMockSettings({});
    renderRegisterPage();

    const link = getLoginLink();

    expect(link).toHaveAttribute("href", "/login");
    // Строка целиком — «Уже есть аккаунт? Войти», а не большой блок страницы.
    expect(link.parentElement).toHaveTextContent(
      /^Уже есть аккаунт\?\s*Войти$/,
    );
    expect(
      getSubmitButton().compareDocumentPosition(link) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    [
      "после ошибок полей",
      async () => {
        stubMockSettings({});
        const { user } = renderRegisterPage();
        await user.click(getSubmitButton());
        await waitFor(() => expectFieldError(getNameField(), "Укажите имя"));
      },
    ],
    [
      "во время ожидания",
      async () => {
        stubMockSettings({ result: "success", delayMs: "10000" });
        const { user } = renderRegisterPage();
        await fillForm(user);
        await user.click(getSubmitButton());
        await waitFor(expectPending);
      },
    ],
    [
      "при ошибке настройки",
      async () => {
        stubMockSettings({ result: "succes" });
        renderRegisterPage();
        expect(screen.getByText(CONFIGURATION_ERROR_TEXT)).toBeVisible();
      },
    ],
  ])("Ссылка доступна %s", async (_state, arrange) => {
    await arrange();

    const link = getLoginLink();
    act(() => link.focus());

    expect(link).toHaveAttribute("href", "/login");
    expect(link).not.toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveFocus();
  });
});

describe("Успешная регистрация", () => {
  it('Переход в кабинет: replace("/warehouses") один раз, без push', async () => {
    await submitWithMockResult("success");

    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(router.replace).toHaveBeenCalledWith("/warehouses");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("Ожидание до перехода: форма остаётся в ожидании", async () => {
    await submitWithMockResult("success");

    await waitFor(() => expect(router.replace).toHaveBeenCalled());

    expectPending();
  });

  it("Тестовый обработчик не создаёт сессию: cookie и хранилища пусты", async () => {
    localStorage.clear();
    sessionStorage.clear();

    await submitWithMockResult("success");
    await waitFor(() => expect(router.replace).toHaveBeenCalled());

    expect(document.cookie).toBe("");
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});

describe("Уход со страницы до результата", () => {
  it("Страница закрыта до успеха: переход в кабинет не выполняется", async () => {
    // Успех завершает тест, а не таймер: так он приходит строго после
    // размонтирования, даже на загруженной машине.
    const controlledSubmit = createControlledSubmit();
    submitOverride.current = controlledSubmit.submitRegistration;
    stubMockSettings({ result: "success" });
    const { user, unmount } = renderRegisterPage();

    await fillForm(user);
    await user.click(getSubmitButton());
    await waitFor(() =>
      expect(controlledSubmit.submitRegistration).toHaveBeenCalledTimes(1),
    );

    unmount();
    await controlledSubmit.resolveSubmit("success");
    await flushAsync();

    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("Настройки тестового обработчика", () => {
  it("Результат email-taken: сообщение под почтой, перехода нет", async () => {
    await submitWithMockResult("email-taken");

    await waitFor(() =>
      expectFieldError(getEmailField(), "Эта почта уже зарегистрирована"),
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("Результат technical-error: общая ошибка, перехода нет", async () => {
    await submitWithMockResult("technical-error");

    expect(await screen.findByText(TECHNICAL_ERROR_TEXT)).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("Настройка ручной проверки", () => {
  // Задержку и результат по настройкам проверяют тесты тестового обработчика
  // (mock-submit-registration.test.ts). Здесь — что страница передаёт ему
  // настройки и подставляет значения по умолчанию только для незаданных.
  // Обработчик управляемый, поэтому тест не ждёт 1500 мс по умолчанию.
  it.each([
    ["Настройки отсутствуют", {}, { result: "success", delayMs: 1500 }],
    [
      "Задан только результат",
      { result: "email-taken" },
      { result: "email-taken", delayMs: 1500 },
    ],
    [
      "Задана только задержка",
      { delayMs: "3000" },
      { result: "success", delayMs: 3000 },
    ],
  ])(
    "%s: страница передаёт обработчику результат и задержку",
    async (_case, settings, expectedConfig) => {
      const controlledSubmit = createControlledSubmit();
      submitOverride.current = controlledSubmit.submitRegistration;
      stubMockSettings(settings);
      const { user } = renderRegisterPage();

      await fillForm(user);
      await user.click(getSubmitButton());
      await waitFor(() =>
        expect(controlledSubmit.submitRegistration).toHaveBeenCalledTimes(1),
      );

      const configs = vi
        .mocked(createMockSubmitRegistration)
        .mock.calls.map(([config]) => config);

      expect(configs.length).toBeGreaterThan(0);
      for (const config of configs) {
        expect(config).toEqual(expectedConfig);
      }
    },
  );
});

describe("Защита пароля", () => {
  const PASSWORD = "Sklad-2026";

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // С настоящим тестовым обработчиком: пароль не должен попасть в журнал
  // ни из обработчика, ни из страницы (замечание StasKobles в ревью тестов).
  it.each([
    [
      "success",
      () => waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1)),
    ],
    [
      "email-taken",
      () =>
        waitFor(() =>
          expectFieldError(getEmailField(), "Эта почта уже зарегистрирована"),
        ),
    ],
    [
      "technical-error",
      async () =>
        expect(await screen.findByText(TECHNICAL_ERROR_TEXT)).toBeVisible(),
    ],
  ])(
    "Результат %s: пароля нет в консоли, хранилищах и cookie",
    async (result, waitForResult) => {
      const expectPasswordNotLeaked = watchPasswordLeaks();

      await submitWithMockResult(result, { password: PASSWORD });
      await waitForResult();
      await flushAsync();

      expectPasswordNotLeaked(PASSWORD);
    },
  );
});

describe("Ошибки настройки тестового обработчика", () => {
  it.each([
    ["неизвестный результат succes", { result: "succes" }],
    ["задержка -1", { delayMs: "-1" }],
    ["задержка 10001", { delayMs: "10001" }],
    ["задержка 1.5", { delayMs: "1.5" }],
    ["задержка abc", { delayMs: "abc" }],
    ["пустой результат", { result: "", delayMs: "0" }],
    ["пустая задержка", { result: "success", delayMs: "" }],
  ])("%s: ошибка настройки видна с открытия формы", (_case, settings) => {
    stubMockSettings(settings);
    renderRegisterPage();

    expect(screen.getByText(CONFIGURATION_ERROR_TEXT)).toBeVisible();
  });

  it("Неизвестный результат: корректная отправка без ожидания и перехода", async () => {
    // Задержка 0: если обработчик всё же вызовут, результат придёт сразу.
    stubMockSettings({ result: "succes", delayMs: "0" });
    const { user } = renderRegisterPage();

    await fillForm(user);
    await user.click(getSubmitButton());
    await flushAsync();
    await flushAsync();

    expectNotPending();
    expect(screen.getByText(CONFIGURATION_ERROR_TEXT)).toBeVisible();
    expect(screen.queryByText(TECHNICAL_ERROR_TEXT)).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});
