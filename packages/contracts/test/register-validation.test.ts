import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { validateRegisterRequest } from "../src/index";

const base = {
  email: "user@example.com",
  password: "Ab1!defg",
  name: "Иван",
};

const allRequired = {
  code: "VALIDATION_FAILED",
  message: "Проверьте поля формы",
  fields: {
    email: ["REQUIRED"],
    password: ["REQUIRED"],
    name: ["REQUIRED"],
  },
};

function register(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return { ...base, ...overrides };
}

function validationError(
  fields: Record<string, string[]>,
): Record<string, unknown> {
  return {
    code: "VALIDATION_FAILED",
    message: "Проверьте поля формы",
    fields,
  };
}

function invalidRequest(): Record<string, unknown> {
  return { code: "INVALID_REQUEST", message: "Некорректный запрос" };
}

void describe("validateRegisterRequest", () => {
  void it("accepts a valid registration and returns normalized data", () => {
    const result = validateRegisterRequest(
      register({ email: "  USER@Example.COM  ", name: "  Иван  " }),
    );
    assert.deepEqual(result, {
      email: "user@example.com",
      password: "Ab1!defg",
      name: "Иван",
    });
  });

  void it("accepts a password of exactly 8 code points", () => {
    const result = validateRegisterRequest(register({ password: "Ab1!defg" }));
    assert.deepEqual(result, base);
  });

  void it("accepts a password of exactly 36 code points", () => {
    const password = `Ab1!${"x".repeat(32)}`;
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  void it("rejects a password of 7 code points with PASSWORD_TOO_SHORT", () => {
    const result = validateRegisterRequest(register({ password: "Ab1!def" }));
    assert.deepEqual(
      result,
      validationError({ password: ["PASSWORD_TOO_SHORT"] }),
    );
  });

  void it("rejects a password of 37 code points with PASSWORD_TOO_LONG", () => {
    const password = `Ab1!${"x".repeat(33)}`;
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(
      result,
      validationError({ password: ["PASSWORD_TOO_LONG"] }),
    );
  });

  void it("accepts a password longer than 36 UTF-16 units but 36 code points", () => {
    const password = `Ab1!defg${"😀".repeat(28)}`;
    assert.equal(password.length, 64);
    assert.equal(Array.from(password).length, 36);
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  void it("rejects a password without a digit", () => {
    const result = validateRegisterRequest(register({ password: "Abc!defg" }));
    assert.deepEqual(result, validationError({ password: ["PASSWORD_WEAK"] }));
  });

  void it("rejects a password without an uppercase letter", () => {
    const result = validateRegisterRequest(register({ password: "ab1!defg" }));
    assert.deepEqual(result, validationError({ password: ["PASSWORD_WEAK"] }));
  });

  void it("rejects a password without a lowercase letter", () => {
    const result = validateRegisterRequest(register({ password: "AB1!DEFG" }));
    assert.deepEqual(result, validationError({ password: ["PASSWORD_WEAK"] }));
  });

  void it("rejects a password without a special character", () => {
    const result = validateRegisterRequest(register({ password: "Ab1cdefg" }));
    assert.deepEqual(result, validationError({ password: ["PASSWORD_WEAK"] }));
  });

  void it("does not treat a space as a special character", () => {
    const result = validateRegisterRequest(register({ password: "Ab1 defg" }));
    assert.deepEqual(result, validationError({ password: ["PASSWORD_WEAK"] }));
  });

  void it("accepts a password with non-ASCII letters and digit", () => {
    const password = "Жж٣!Жжжж";
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  void it("treats a non-decimal Unicode number as a special character", () => {
    const password = "Ab1cdef²";
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  void it("preserves leading and trailing spaces in the password", () => {
    const password = "  Ab1!def  ";
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  void it("normalizes email edge spaces and case", () => {
    const result = validateRegisterRequest(
      register({ email: "  USER@Example.COM  " }),
    );
    assert.deepEqual(result, { ...base, email: "user@example.com" });
  });

  void it("rejects an email without @", () => {
    const result = validateRegisterRequest(
      register({ email: "userexample.com" }),
    );
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  void it("rejects an email with an inner space", () => {
    const result = validateRegisterRequest(
      register({ email: "us er@example.com" }),
    );
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  void it("rejects an email with an empty local part", () => {
    const result = validateRegisterRequest(register({ email: "@example.com" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  void it("rejects an email with an empty domain", () => {
    const result = validateRegisterRequest(register({ email: "user@" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  void it("returns only REQUIRED for empty field values", () => {
    assert.deepEqual(
      validateRegisterRequest({ email: "", password: "", name: "" }),
      allRequired,
    );
    assert.deepEqual(
      validateRegisterRequest({ email: "   ", password: "", name: "   " }),
      allRequired,
    );
  });

  void it("rejects an email of 255 code points", () => {
    const email = `${"a".repeat(250)}@b.co`;
    assert.equal(Array.from(email).length, 255);
    const result = validateRegisterRequest(register({ email }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  void it("accepts an email of exactly 254 code points", () => {
    const email = `${"a".repeat(249)}@b.co`;
    assert.equal(Array.from(email).length, 254);
    const result = validateRegisterRequest(register({ email }));
    assert.deepEqual(result, { ...base, email });
  });

  void it("accepts an email of 254 code points with edge spaces", () => {
    const email = `${"a".repeat(249)}@b.co`;
    const result = validateRegisterRequest(register({ email: `  ${email}  ` }));
    assert.deepEqual(result, { ...base, email });
  });

  void it("accepts an email without a dot in the domain", () => {
    const email = "user@example";
    const result = validateRegisterRequest(register({ email }));
    assert.deepEqual(result, { ...base, email });
  });

  void it("rejects a name of 1 code point", () => {
    const result = validateRegisterRequest(register({ name: "Я" }));
    assert.deepEqual(result, validationError({ name: ["NAME_TOO_SHORT"] }));
  });

  void it("rejects a name of 65 code points", () => {
    const name = "А".repeat(65);
    const result = validateRegisterRequest(register({ name }));
    assert.deepEqual(result, validationError({ name: ["NAME_TOO_LONG"] }));
  });

  void it("accepts a name of exactly 2 code points", () => {
    const result = validateRegisterRequest(register({ name: "Ив" }));
    assert.deepEqual(result, { ...base, name: "Ив" });
  });

  void it("accepts a name of exactly 64 code points", () => {
    const name = "И".repeat(64);
    const result = validateRegisterRequest(register({ name }));
    assert.deepEqual(result, { ...base, name });
  });

  void it("accepts a name of 64 code points with edge spaces", () => {
    const name = "И".repeat(64);
    const result = validateRegisterRequest(register({ name: `  ${name}  ` }));
    assert.deepEqual(result, { ...base, name });
  });

  void it("accepts an astral name of 64 code points", () => {
    const name = "😀".repeat(64);
    assert.equal(name.length, 128);
    assert.equal(Array.from(name).length, 64);
    const result = validateRegisterRequest(register({ name }));
    assert.deepEqual(result, { ...base, name });
  });

  void it("trims name edges and preserves inner spaces", () => {
    const result = validateRegisterRequest(
      register({ name: "  Иван Петров  " }),
    );
    assert.deepEqual(result, { ...base, name: "Иван Петров" });
  });

  void it("returns PASSWORD_TOO_SHORT and PASSWORD_WEAK in canonical order", () => {
    const result = validateRegisterRequest(register({ password: "abcdefg" }));
    assert.deepEqual(
      result,
      validationError({
        password: ["PASSWORD_TOO_SHORT", "PASSWORD_WEAK"],
      }),
    );
  });

  void it("returns PASSWORD_TOO_LONG and PASSWORD_WEAK in canonical order", () => {
    const password = "a".repeat(37);
    const result = validateRegisterRequest(register({ password }));
    assert.deepEqual(
      result,
      validationError({
        password: ["PASSWORD_TOO_LONG", "PASSWORD_WEAK"],
      }),
    );
  });

  void it("treats an empty body as missing fields", () => {
    assert.deepEqual(validateRegisterRequest(undefined), allRequired);
  });

  void it("treats an empty object as missing fields", () => {
    assert.deepEqual(validateRegisterRequest({}), allRequired);
  });

  void it("returns REQUIRED for a missing field in a partial registration", () => {
    const result = validateRegisterRequest({
      password: "Ab1!defg",
      name: "Иван",
    });
    assert.deepEqual(result, validationError({ email: ["REQUIRED"] }));
  });

  void it("rejects a wrong type without fields", () => {
    const result = validateRegisterRequest(register({ email: 42 }));
    assert.deepEqual(result, invalidRequest());
  });

  void it("rejects a non-object body", () => {
    for (const body of [null, "register", 42, true, ["user@example.com"]]) {
      assert.deepEqual(validateRegisterRequest(body), invalidRequest());
    }
  });

  void it("rejects an extra field", () => {
    const result = validateRegisterRequest(register({ role: "admin" }));
    assert.deepEqual(result, invalidRequest());
  });

  void it("returns all invalid fields in the documented shape", () => {
    const result = validateRegisterRequest({
      email: "userexample.com",
      password: "abcdefg",
      name: "Я",
    });
    assert.deepEqual(result, {
      code: "VALIDATION_FAILED",
      message: "Проверьте поля формы",
      fields: {
        email: ["EMAIL_INVALID"],
        password: ["PASSWORD_TOO_SHORT", "PASSWORD_WEAK"],
        name: ["NAME_TOO_SHORT"],
      },
    });
  });
});
