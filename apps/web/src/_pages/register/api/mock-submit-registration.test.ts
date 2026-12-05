import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createMockSubmitRegistration } from "./mock-submit-registration";

const data = {
  name: "Анна",
  email: "anna@example.com",
  password: "Ab1!efgh",
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it.each([
  ["success", 1500],
  ["email-taken", 1500],
  ["technical-error", 3000],
] as const)(
  "возвращает %s только после задержки %i мс",
  async (result, delayMs) => {
    const submitRegistration = createMockSubmitRegistration({
      result,
      delayMs,
    });
    const onResult = vi.fn();
    void submitRegistration(data).then(onResult);

    await vi.advanceTimersByTimeAsync(delayMs - 1);
    expect(onResult).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onResult).toHaveBeenCalledWith(result);
  },
);

it("с задержкой 0 мс возвращает результат сразу после срабатывания таймера", async () => {
  const submitRegistration = createMockSubmitRegistration({
    result: "success",
    delayMs: 0,
  });
  const onResult = vi.fn();
  void submitRegistration(data).then(onResult);

  await vi.advanceTimersByTimeAsync(0);
  expect(onResult).toHaveBeenCalledWith("success");
});

it("Выбор тестового результата: результат не зависит от значений полей", async () => {
  const submitRegistration = createMockSubmitRegistration({
    result: "email-taken",
    delayMs: 0,
  });
  const onResults = vi.fn();
  void Promise.all([
    submitRegistration(data),
    submitRegistration({
      name: "Борис",
      email: "new-user@example.com",
      password: "Zz9#zzzz",
    }),
  ]).then(onResults);

  await vi.advanceTimersByTimeAsync(0);
  expect(onResults).toHaveBeenCalledWith(["email-taken", "email-taken"]);
});
