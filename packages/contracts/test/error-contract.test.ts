import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ERROR_MESSAGES,
  createErrorResponse,
  errorResponseByCode,
  errorResponseSchema,
  fieldViolationsSchema,
  userResponseSchema,
  userSchema,
  type ErrorCode,
  type FieldViolations,
} from "../src/index";

const catalog = {
  INVALID_REQUEST: "Некорректный запрос",
  VALIDATION_FAILED: "Проверьте поля формы",
  EMAIL_ALREADY_TAKEN: "Адрес уже зарегистрирован",
  INVALID_CREDENTIALS: "Неверная почта или пароль",
  UNAUTHENTICATED: "Требуется вход",
  CSRF_REJECTED: "Источник запроса недопустим",
  TOO_MANY_ATTEMPTS: "Слишком много попыток. Повторите позже.",
  EMAIL_RATE_LIMITED: "Слишком много попыток. Повторите позже.",
  REGISTRATION_RATE_LIMITED: "Слишком много попыток. Повторите позже.",
  ROUTE_NOT_FOUND: "Маршрут не найден",
  METHOD_NOT_ALLOWED: "Метод не поддерживается",
  SERVICE_UNAVAILABLE: "Сервис временно недоступен. Повторите позже.",
  INTERNAL_ERROR: "Внутренняя ошибка сервера",
};

const codesWithoutFields: ErrorCode[] = [
  "INVALID_REQUEST",
  "INVALID_CREDENTIALS",
  "UNAUTHENTICATED",
  "CSRF_REJECTED",
  "TOO_MANY_ATTEMPTS",
  "EMAIL_RATE_LIMITED",
  "REGISTRATION_RATE_LIMITED",
  "ROUTE_NOT_FOUND",
  "METHOD_NOT_ALLOWED",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
];

const user = {
  uuid: "11111111-2222-4333-8444-555555555555",
  email: "user@example.com",
  name: "Иван Петров",
  createdAt: "2026-11-30T12:00:00Z",
};

void describe("error contract", () => {
  void it("createErrorResponse returns code and message without fields for INVALID_CREDENTIALS", () => {
    const error = createErrorResponse("INVALID_CREDENTIALS");
    assert.deepEqual(error, {
      code: "INVALID_CREDENTIALS",
      message: "Неверная почта или пароль",
    });
    assert.ok(!("fields" in error));
  });

  void it("createErrorResponse sorts field codes", () => {
    assert.deepEqual(
      createErrorResponse("VALIDATION_FAILED", {
        password: ["PASSWORD_WEAK", "PASSWORD_TOO_SHORT"],
        name: ["NAME_TOO_LONG", "NAME_TOO_SHORT"],
      }),
      {
        code: "VALIDATION_FAILED",
        message: "Проверьте поля формы",
        fields: {
          password: ["PASSWORD_TOO_SHORT", "PASSWORD_WEAK"],
          name: ["NAME_TOO_SHORT", "NAME_TOO_LONG"],
        },
      },
    );
  });

  void it("rejects field codes that do not belong to their field", () => {
    const invalidFields = [
      { email: ["PASSWORD_WEAK"] },
      { password: ["EMAIL_INVALID"] },
      { name: ["EMAIL_ALREADY_TAKEN"] },
      { email: ["REQUIRED", "EMAIL_INVALID"] },
      { password: ["REQUIRED", "PASSWORD_WEAK"] },
      { name: ["REQUIRED", "NAME_TOO_SHORT"] },
    ];

    for (const fields of invalidFields) {
      assert.equal(fieldViolationsSchema.safeParse(fields).success, false);
      assert.equal(
        errorResponseByCode.VALIDATION_FAILED.safeParse({
          code: "VALIDATION_FAILED",
          message: ERROR_MESSAGES.VALIDATION_FAILED,
          fields,
        }).success,
        false,
      );
      assert.throws(() =>
        createErrorResponse(
          "VALIDATION_FAILED",
          fields as unknown as FieldViolations,
        ),
      );
    }
  });

  void it("every top-level code message matches the catalog", () => {
    assert.deepEqual(ERROR_MESSAGES, catalog);
  });

  void it("exposes exactly one message per error code", () => {
    assert.deepEqual(
      Object.keys(ERROR_MESSAGES).sort(),
      Object.keys(errorResponseByCode).sort(),
    );
    for (const message of Object.values(ERROR_MESSAGES)) {
      assert.equal(typeof message, "string");
      assert.ok(message.length > 0);
    }
  });

  void it("parses the exact EMAIL_ALREADY_TAKEN body", () => {
    const body = {
      code: "EMAIL_ALREADY_TAKEN",
      message: "Адрес уже зарегистрирован",
      fields: { email: ["EMAIL_ALREADY_TAKEN"] },
    };
    assert.deepEqual(errorResponseByCode.EMAIL_ALREADY_TAKEN.parse(body), body);
    assert.deepEqual(errorResponseSchema.parse(body), body);
    const variants: Record<string, unknown>[] = [
      {
        ...body,
        fields: {
          email: ["EMAIL_ALREADY_TAKEN", "EMAIL_ALREADY_TAKEN"],
        },
      },
      { ...body, fields: { email: ["UNKNOWN_CODE"] } },
      { ...body, fields: { email: ["EMAIL_INVALID"] } },
      {
        ...body,
        fields: {
          email: ["EMAIL_ALREADY_TAKEN"],
          password: ["REQUIRED"],
        },
      },
      { ...body, message: "Адрес занят" },
      { code: "EMAIL_ALREADY_TAKEN", message: "Адрес уже зарегистрирован" },
    ];
    for (const variant of variants) {
      assert.equal(
        errorResponseByCode.EMAIL_ALREADY_TAKEN.safeParse(variant).success,
        false,
      );
      assert.equal(errorResponseSchema.safeParse(variant).success, false);
    }
  });

  void it("parses INVALID_REQUEST without fields and VALIDATION_FAILED with fields", () => {
    const invalidRequest = {
      code: "INVALID_REQUEST",
      message: "Некорректный запрос",
    };
    assert.deepEqual(
      errorResponseByCode.INVALID_REQUEST.parse(invalidRequest),
      invalidRequest,
    );
    const validationFailed = {
      code: "VALIDATION_FAILED",
      message: "Проверьте поля формы",
      fields: {
        email: ["EMAIL_INVALID"],
        password: ["PASSWORD_TOO_SHORT", "PASSWORD_WEAK"],
        name: ["NAME_TOO_SHORT"],
      },
    };
    assert.deepEqual(
      errorResponseByCode.VALIDATION_FAILED.parse(validationFailed),
      validationFailed,
    );
    assert.deepEqual(errorResponseSchema.parse(invalidRequest), invalidRequest);
    assert.deepEqual(
      errorResponseSchema.parse(validationFailed),
      validationFailed,
    );
    const variants: Record<string, unknown>[] = [
      {
        code: "VALIDATION_FAILED",
        message: "Проверьте поля формы",
      },
      { ...validationFailed, fields: { email: ["UNKNOWN_CODE"] } },
      { ...validationFailed, message: "Проверьте данные формы" },
      { code: "INVALID_REQUEST", message: "Прочее сообщение" },
      { ...invalidRequest, fields: { email: ["REQUIRED"] } },
      { ...invalidRequest, status: 400 },
      { ...validationFailed, status: 400 },
    ];
    for (const variant of variants) {
      assert.equal(
        errorResponseByCode.VALIDATION_FAILED.safeParse(variant).success,
        false,
      );
      assert.equal(
        errorResponseByCode.INVALID_REQUEST.safeParse(variant).success,
        false,
      );
      assert.equal(errorResponseSchema.safeParse(variant).success, false);
    }
  });

  void it("rejects validation fields with empty violation lists", () => {
    const body = {
      code: "VALIDATION_FAILED",
      message: "Проверьте поля формы",
      fields: { email: [] },
    };

    assert.equal(
      errorResponseByCode.VALIDATION_FAILED.safeParse(body).success,
      false,
    );
    assert.equal(errorResponseSchema.safeParse(body).success, false);
    assert.throws(() =>
      createErrorResponse("VALIDATION_FAILED", { email: [] }),
    );
  });

  void it("rejects validation field codes outside canonical order", () => {
    const body = {
      code: "VALIDATION_FAILED",
      message: "Проверьте поля формы",
      fields: { password: ["PASSWORD_WEAK", "PASSWORD_TOO_SHORT"] },
    };
    const duplicateCodes = {
      ...body,
      fields: { password: ["PASSWORD_TOO_SHORT", "PASSWORD_TOO_SHORT"] },
    };

    for (const invalidBody of [body, duplicateCodes]) {
      assert.equal(
        errorResponseByCode.VALIDATION_FAILED.safeParse(invalidBody).success,
        false,
      );
      assert.equal(errorResponseSchema.safeParse(invalidBody).success, false);
    }
  });

  void it("parses both login 429 bodies", () => {
    const tooManyAttempts = {
      code: "TOO_MANY_ATTEMPTS",
      message: "Слишком много попыток. Повторите позже.",
    };
    const emailRateLimited = {
      code: "EMAIL_RATE_LIMITED",
      message: "Слишком много попыток. Повторите позже.",
    };
    assert.deepEqual(
      errorResponseByCode.TOO_MANY_ATTEMPTS.parse(tooManyAttempts),
      tooManyAttempts,
    );
    assert.deepEqual(
      errorResponseByCode.EMAIL_RATE_LIMITED.parse(emailRateLimited),
      emailRateLimited,
    );
    assert.deepEqual(
      errorResponseSchema.parse(tooManyAttempts),
      tooManyAttempts,
    );
    assert.deepEqual(
      errorResponseSchema.parse(emailRateLimited),
      emailRateLimited,
    );
  });

  void it("rejects fields for every error code that does not allow them", () => {
    for (const code of codesWithoutFields) {
      const body = {
        code,
        message: ERROR_MESSAGES[code],
        fields: { email: ["REQUIRED"] },
      };
      assert.equal(
        errorResponseByCode[code].safeParse(body).success,
        false,
        code,
      );
      assert.equal(errorResponseSchema.safeParse(body).success, false, code);
    }
  });

  void it("keeps password, hash and session id out of the user object", () => {
    assert.deepEqual(Object.keys(userSchema.parse(user)).sort(), [
      "createdAt",
      "email",
      "name",
      "uuid",
    ]);
    assert.deepEqual(Object.keys(userResponseSchema.parse({ user })), ["user"]);
    for (const key of ["password", "passwordHash", "hash", "sessionId"]) {
      assert.equal(
        userSchema.safeParse({ ...user, [key]: "secret" }).success,
        false,
        key,
      );
      assert.equal(
        userResponseSchema.safeParse({ user: { ...user, [key]: "secret" } })
          .success,
        false,
        key,
      );
      assert.equal(
        userResponseSchema.safeParse({ user, [key]: "secret" }).success,
        false,
        key,
      );
    }
  });

  void it("accepts a valid user object", () => {
    assert.deepEqual(userSchema.parse(user), user);
    assert.deepEqual(userResponseSchema.parse({ user }), { user });
  });

  void it("accepts createdAt with Z", () => {
    assert.equal(
      userSchema.safeParse({
        ...user,
        createdAt: "2026-01-15T10:30:00Z",
      }).success,
      true,
    );
    assert.equal(
      userSchema.safeParse({
        ...user,
        createdAt: "2026-01-15T10:30:00.123Z",
      }).success,
      true,
    );
  });

  void it("accepts createdAt with +00:00", () => {
    assert.equal(
      userSchema.safeParse({
        ...user,
        createdAt: "2026-01-15T10:30:00+00:00",
      }).success,
      true,
    );
  });

  void it("rejects a malformed uuid and createdAt", () => {
    const invalidUuid = { ...user, uuid: "not-a-uuid" };
    const invalidTimestamp = { ...user, createdAt: "not-a-date" };
    const nonUtcTimestamp = {
      ...user,
      createdAt: "2026-01-15T10:30:00+03:00",
    };

    for (const invalidUser of [
      invalidUuid,
      invalidTimestamp,
      nonUtcTimestamp,
    ]) {
      assert.equal(userSchema.safeParse(invalidUser).success, false);
      assert.equal(
        userResponseSchema.safeParse({ user: invalidUser }).success,
        false,
      );
    }
  });
});
