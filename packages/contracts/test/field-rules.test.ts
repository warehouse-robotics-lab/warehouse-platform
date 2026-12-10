import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  EMAIL_MAX_LENGTH,
  FIELD_CODE_ORDER,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  orderFieldCodes,
} from "../src/index";

void describe("field rules", () => {
  void it("constants match the agreed limits", () => {
    assert.equal(EMAIL_MAX_LENGTH, 254);
    assert.equal(PASSWORD_MIN_LENGTH, 8);
    assert.equal(PASSWORD_MAX_LENGTH, 36);
    assert.equal(NAME_MIN_LENGTH, 2);
    assert.equal(NAME_MAX_LENGTH, 64);
  });

  void it("orderFieldCodes returns the canonical order", () => {
    assert.deepEqual(FIELD_CODE_ORDER, [
      "REQUIRED",
      "EMAIL_INVALID",
      "PASSWORD_TOO_SHORT",
      "PASSWORD_TOO_LONG",
      "NAME_TOO_SHORT",
      "NAME_TOO_LONG",
      "PASSWORD_WEAK",
      "EMAIL_ALREADY_TAKEN",
    ]);
    assert.deepEqual(
      orderFieldCodes([
        "EMAIL_ALREADY_TAKEN",
        "PASSWORD_WEAK",
        "PASSWORD_TOO_LONG",
        "NAME_TOO_SHORT",
        "REQUIRED",
        "EMAIL_INVALID",
      ]),
      [
        "REQUIRED",
        "EMAIL_INVALID",
        "PASSWORD_TOO_LONG",
        "NAME_TOO_SHORT",
        "PASSWORD_WEAK",
        "EMAIL_ALREADY_TAKEN",
      ],
    );
    assert.deepEqual(orderFieldCodes(["PASSWORD_WEAK"]), ["PASSWORD_WEAK"]);
    assert.deepEqual(orderFieldCodes([]), []);
  });
});
