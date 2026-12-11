import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  registrationSchema,
  type RegistrationFormValues,
} from "./registration-schema";

const validValues: RegistrationFormValues = {
  name: "Анна",
  email: "anna@example.com",
  password: "Ab1!efgh",
};

/**
 * Коды нарушений по полям в формате Zod: `{ поле: [коды] }`. Корректные поля
 * в результат не попадают, поэтому `toEqual` проверяет и само нарушение,
 * и то, что других нарушений нет.
 */
function fieldErrorCodes(values: Partial<RegistrationFormValues>) {
  const result = registrationSchema.safeParse({ ...validValues, ...values });

  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

function parseValues(values: Partial<RegistrationFormValues>) {
  return registrationSchema.parse({ ...validValues, ...values });
}

// Почта из 254 символов: 242 + «@example.com» (12).
const email254 = `${"a".repeat(242)}@example.com`;

it("принимает корректные значения без нарушений", () => {
  expect(fieldErrorCodes({})).toEqual({});
});

describe("Проверка до и после первой отправки", () => {
  it("Отправка пустой формы: каждое поле обязательно", () => {
    expect(fieldErrorCodes({ name: "", email: "", password: "" })).toEqual({
      name: ["REQUIRED"],
      email: ["REQUIRED"],
      password: ["REQUIRED"],
    });
  });
});

describe("Одно сообщение на поле", () => {
  it("Короткий и слабый пароль: только нарушение длины", () => {
    expect(fieldErrorCodes({ password: "abc" })).toEqual({
      password: ["PASSWORD_TOO_SHORT"],
    });
  });

  it("длинный и слабый пароль: только нарушение длины", () => {
    expect(fieldErrorCodes({ password: "a".repeat(40) })).toEqual({
      password: ["PASSWORD_TOO_LONG"],
    });
  });
});

describe("Правила имени", () => {
  it("Имя из пробелов", () => {
    expect(fieldErrorCodes({ name: "   " })).toEqual({ name: ["REQUIRED"] });
  });

  it("Имя из одного символа после удаления крайних пробелов", () => {
    expect(fieldErrorCodes({ name: "  Я  " })).toEqual({
      name: ["NAME_TOO_SHORT"],
    });
  });

  it("Имя длиннее максимума", () => {
    expect(fieldErrorCodes({ name: "а".repeat(65) })).toEqual({
      name: ["NAME_TOO_LONG"],
    });
  });

  it.each([
    ["2", "Ян"],
    ["64", "а".repeat(64)],
  ])("Граничные длины имени: %s символа", (_length, name) => {
    expect(fieldErrorCodes({ name })).toEqual({});
  });

  it("Длина имени в кодовых точках: «😀» — один символ", () => {
    expect(fieldErrorCodes({ name: "😀" })).toEqual({
      name: ["NAME_TOO_SHORT"],
    });
  });

  it("Максимальная длина имени в кодовых точках: 64 эмодзи", () => {
    expect(fieldErrorCodes({ name: "😀".repeat(64) })).toEqual({});
  });

  it("Нормализация имени: крайние пробелы удаляются, внутренние остаются", () => {
    expect(parseValues({ name: "  Анна  Смирнова  " }).name).toBe(
      "Анна  Смирнова",
    );
  });
});

describe("Правила почты", () => {
  it("Почта из пробелов", () => {
    expect(fieldErrorCodes({ email: "   " })).toEqual({
      email: ["REQUIRED"],
    });
  });

  it.each([
    ["Почта без @", "userexample.com"],
    ["Пустая часть адреса до @", "@example.com"],
    ["Пустая часть адреса после @", "user@"],
    ["Пробел внутри адреса", "us er@example.com"],
    ["Почта длиннее 254 символов", `a${email254}`],
  ])("%s", (_scenario, email) => {
    expect(fieldErrorCodes({ email })).toEqual({ email: ["EMAIL_INVALID"] });
  });

  it.each([
    ["без точки в домене", "user@localhost"],
    ["длиной 254 символа", email254],
  ])("Допустимые адреса: %s", (_scenario, email) => {
    expect(fieldErrorCodes({ email })).toEqual({});
  });

  it("Несколько «@»: адрес проходит без изменений", () => {
    expect(fieldErrorCodes({ email: "user@team@example.com" })).toEqual({});
    expect(parseValues({ email: "user@team@example.com" }).email).toBe(
      "user@team@example.com",
    );
  });

  it("Длина почты после нормализации: крайние пробелы не считаются", () => {
    const email = `  ${email254}  `;

    expect(fieldErrorCodes({ email })).toEqual({});
    expect(parseValues({ email }).email).toBe(email254);
  });

  it("Длина почты в кодовых точках: эмодзи — один символ", () => {
    // 10 эмодзи + 232 «a» + «@example.com» = 254 кодовые точки, `.length` = 264.
    const email = `${"😀".repeat(10)}${"a".repeat(232)}@example.com`;

    expect(fieldErrorCodes({ email })).toEqual({});
  });

  it("Нормализация почты: крайние пробелы и нижний регистр", () => {
    expect(parseValues({ email: "  Anna@Example.COM  " }).email).toBe(
      "anna@example.com",
    );
  });
});

describe("Длина пароля", () => {
  it("Пароль не заполнен", () => {
    expect(fieldErrorCodes({ password: "" })).toEqual({
      password: ["REQUIRED"],
    });
  });

  it("Пароль короче минимума: 7 символов", () => {
    expect(fieldErrorCodes({ password: "Ab1!efg" })).toEqual({
      password: ["PASSWORD_TOO_SHORT"],
    });
  });

  it("Пароль длиннее максимума: 40 символов", () => {
    expect(fieldErrorCodes({ password: `Ab1!${"e".repeat(36)}` })).toEqual({
      password: ["PASSWORD_TOO_LONG"],
    });
  });

  it.each([
    ["8", "Ab1!efgh"],
    ["36", `Ab1!${"e".repeat(32)}`],
  ])("Граничные длины пароля: %s символов", (_length, password) => {
    expect(fieldErrorCodes({ password })).toEqual({});
  });

  it("Длина пароля в кодовых точках: «Ab1!😀😀😀» — 7 символов", () => {
    expect(fieldErrorCodes({ password: "Ab1!😀😀😀" })).toEqual({
      password: ["PASSWORD_TOO_SHORT"],
    });
  });
});

describe("Состав пароля", () => {
  it.each([
    ["без цифры", "Abcdefg!"],
    ["без заглавной буквы", "abcdef1!"],
    ["без строчной буквы", "ABCDEF1!"],
    ["без специального символа", "Abcdefg1"],
  ])("Не хватает одного вида символов: %s", (_scenario, password) => {
    expect(fieldErrorCodes({ password })).toEqual({
      password: ["PASSWORD_WEAK"],
    });
  });

  it("Пробел не считается специальным символом", () => {
    expect(fieldErrorCodes({ password: "Abcdef 12" })).toEqual({
      password: ["PASSWORD_WEAK"],
    });
  });

  it("Пароль из пробелов: не пустой, но слабый", () => {
    expect(fieldErrorCodes({ password: " ".repeat(8) })).toEqual({
      password: ["PASSWORD_WEAK"],
    });
  });

  it("Кириллический пароль", () => {
    expect(fieldErrorCodes({ password: "Пароль-1" })).toEqual({});
  });

  it("эмодзи считается специальным символом", () => {
    expect(fieldErrorCodes({ password: "Abcdef1😀" })).toEqual({});
  });
});

describe("Передача пароля без изменений", () => {
  it("Пароль с крайними пробелами", () => {
    expect(parseValues({ password: "  Ab1!def  " }).password).toBe(
      "  Ab1!def  ",
    );
  });
});
