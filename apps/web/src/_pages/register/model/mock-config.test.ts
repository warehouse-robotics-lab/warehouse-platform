import { describe, expect, it } from "vitest";

import { parseRegistrationMockConfig } from "./mock-config";

describe("Настройка ручной проверки", () => {
  it("Настройки отсутствуют: успех после 1500 мс", () => {
    expect(
      parseRegistrationMockConfig({ result: undefined, delayMs: undefined }),
    ).toEqual({ ok: true, result: "success", delayMs: 1500 });
  });

  it("Задан только результат: «почта уже зарегистрирована» после 1500 мс", () => {
    expect(
      parseRegistrationMockConfig({
        result: "email-taken",
        delayMs: undefined,
      }),
    ).toEqual({ ok: true, result: "email-taken", delayMs: 1500 });
  });

  it("Задана только задержка: успех после 3000 мс", () => {
    expect(
      parseRegistrationMockConfig({ result: undefined, delayMs: "3000" }),
    ).toEqual({ ok: true, result: "success", delayMs: 3000 });
  });

  it.each(["success", "email-taken", "technical-error"] as const)(
    "принимает результат %s",
    (result) => {
      expect(parseRegistrationMockConfig({ result, delayMs: "3000" })).toEqual({
        ok: true,
        result,
        delayMs: 3000,
      });
    },
  );

  it.each([
    ["0", 0],
    ["10000", 10000],
  ] as const)("принимает граничную задержку %s мс", (delayMs, expected) => {
    expect(parseRegistrationMockConfig({ result: "success", delayMs })).toEqual(
      { ok: true, result: "success", delayMs: expected },
    );
  });
});

describe("Ошибки настройки тестового обработчика", () => {
  it.each([
    ["опечатка", "succes"],
    ["результат входа", "invalid-credentials"],
  ])("Неизвестный результат: %s", (_case, result) => {
    expect(parseRegistrationMockConfig({ result, delayMs: "1500" })).toEqual({
      ok: false,
    });
  });

  // « 1500 » и «1e3» `Number()` принял бы как 1500 и 1000, но задержка
  // записывается только цифрами (design.md, решение 7). Добавлены
  // по замечанию StasKobles в ревью тестов.
  it.each(["-1", "10001", "1.5", "abc", " 1500 ", "1e3"])(
    "Некорректная задержка: «%s»",
    (delayMs) => {
      expect(
        parseRegistrationMockConfig({ result: "success", delayMs }),
      ).toEqual({ ok: false });
    },
  );

  it.each([
    ["результат", { result: "", delayMs: "1500" }],
    ["задержка", { result: "success", delayMs: "" }],
  ])(
    "Пустое значение настройки (%s): значение по умолчанию не подставляется",
    (_setting, env) => {
      expect(parseRegistrationMockConfig(env)).toEqual({ ok: false });
    },
  );
});
