import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { validateLoginRequest } from "../src/index";

const base = {
  email: "user@example.com",
  password: "Ab1!defg",
};

function login(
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

describe("validateLoginRequest", () => {
  it("accepts valid credentials and normalizes email", () => {
    const result = validateLoginRequest(
      login({ email: "  USER@Example.COM  " }),
    );
    assert.deepEqual(result, {
      email: "user@example.com",
      password: "Ab1!defg",
    });
  });

  it("preserves the password exactly", () => {
    const password = "  PaSsWoRd!  ";
    const result = validateLoginRequest(login({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  it("normalizes email edge spaces", () => {
    const result = validateLoginRequest(
      login({ email: "  user@example.com  " }),
    );
    assert.deepEqual(result, base);
  });

  it("rejects an email without @", () => {
    const result = validateLoginRequest(login({ email: "userexample.com" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  it("rejects an email with an inner space", () => {
    const result = validateLoginRequest(login({ email: "us er@example.com" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  it("rejects an email with an empty local part", () => {
    const result = validateLoginRequest(login({ email: "@example.com" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  it("rejects an email with an empty domain", () => {
    const result = validateLoginRequest(login({ email: "user@" }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  it("rejects an email longer than 254 code points", () => {
    const email = `${"a".repeat(250)}@b.co`;
    assert.equal(Array.from(email).length, 255);
    const result = validateLoginRequest(login({ email }));
    assert.deepEqual(result, validationError({ email: ["EMAIL_INVALID"] }));
  });

  it("accepts an email of 254 code points after normalization", () => {
    const email = `${"a".repeat(249)}@b.co`;
    assert.equal(Array.from(email).length, 254);
    const result = validateLoginRequest(login({ email: `  ${email}  ` }));
    assert.deepEqual(result, { ...base, email });
  });

  it("accepts a password that violates registration complexity", () => {
    const password = "simple";
    const result = validateLoginRequest(login({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  it("accepts a 37-code-point password", () => {
    const password = "a".repeat(37);
    const result = validateLoginRequest(login({ password }));
    assert.deepEqual(result, { ...base, password });
  });

  it("rejects an extra name field", () => {
    const result = validateLoginRequest(login({ name: "Иван" }));
    assert.deepEqual(result, invalidRequest());
  });

  it("treats an empty body as missing fields", () => {
    assert.deepEqual(
      validateLoginRequest(undefined),
      validationError({
        email: ["REQUIRED"],
        password: ["REQUIRED"],
      }),
    );
  });

  it("returns REQUIRED for a missing field in a partial login", () => {
    const result = validateLoginRequest({ password: "Ab1!defg" });
    assert.deepEqual(result, validationError({ email: ["REQUIRED"] }));
  });

  it("returns only REQUIRED for empty values", () => {
    const expected = validationError({
      email: ["REQUIRED"],
      password: ["REQUIRED"],
    });
    assert.deepEqual(
      validateLoginRequest({ email: "", password: "" }),
      expected,
    );
    assert.deepEqual(
      validateLoginRequest({ email: "   ", password: "" }),
      expected,
    );
  });

  it("rejects a wrong type without fields", () => {
    const result = validateLoginRequest(login({ email: 42 }));
    assert.deepEqual(result, invalidRequest());
  });

  it("rejects a non-object body", () => {
    for (const body of [null, "login", 42, true, ["user@example.com"]]) {
      assert.deepEqual(validateLoginRequest(body), invalidRequest());
    }
  });
});
