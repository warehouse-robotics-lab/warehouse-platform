import { HttpException } from '@nestjs/common';
import { warehouseMapCases } from '../../test/fixtures/warehouse-map';
import {
  parseWarehouseBody,
  parseWarehousePatchBody,
  parseWarehouseUuid,
} from './warehouse-validation';

function capture<T>(
  action: () => T,
): { ok: true; value: T } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: action() };
  } catch (error: unknown) {
    return { ok: false, error };
  }
}

function expectBadRequest(action: () => unknown, body: unknown): void {
  const result = capture(action);
  expect(result.ok).toBe(false);
  if (result.ok) return;

  expect(result.error).toBeInstanceOf(HttpException);
  if (!(result.error instanceof HttpException)) return;

  expect(result.error.getStatus()).toBe(400);
  // Exact comparison also forbids unexpected fields in INVALID_REQUEST.
  expect(result.error.getResponse()).toEqual(body);
}

const required = {
  code: 'VALIDATION_FAILED',
  message: 'Проверьте поля формы',
  fields: { name: ['REQUIRED'] },
};
const tooLong = {
  code: 'VALIDATION_FAILED',
  message: 'Проверьте поля формы',
  fields: { name: ['NAME_TOO_LONG'] },
};
const invalidRequest = {
  code: 'INVALID_REQUEST',
  message: 'Некорректный запрос',
};

describe('parseWarehouseBody', () => {
  it.each(warehouseMapCases)('accepts map as %s on create', (_label, map) => {
    expect(capture(() => parseWarehouseBody({ name: 'Склад', map }))).toEqual({
      ok: true,
      value: { name: 'Склад', map },
    });
  });

  it('still requires a name on create when map is supplied', () => {
    expectBadRequest(() => parseWarehouseBody({ map: {} }), required);
  });

  it.each([
    ['a one-code-point name', 'Я', 'Я'],
    ['an ordinary name', 'Основной склад', 'Основной склад'],
    ['mixed outer whitespace', '\tОсновной склад\u00a0\n', 'Основной склад'],
    ['an internal tab', 'Основной\tсклад', 'Основной\tсклад'],
    ['internal spaces', 'Основной  склад', 'Основной  склад'],
    ['100 ASCII code points', 'a'.repeat(100), 'a'.repeat(100)],
    ['100 emoji code points', '😀'.repeat(100), '😀'.repeat(100)],
    ['100 combining code points', 'a\u0301'.repeat(50), 'a\u0301'.repeat(50)],
    [
      'trim before measuring length',
      `\t${'😀'.repeat(100)}\u00a0`,
      '😀'.repeat(100),
    ],
    ['a non-trimmable zero-width space', '\u200b', '\u200b'],
  ])('accepts %s', (_label, name, expected) => {
    expect(capture(() => parseWarehouseBody({ name }))).toEqual({
      ok: true,
      value: { name: expected },
    });
  });

  it.each([
    ['U+0009', '\u0009'],
    ['U+000A', '\u000a'],
    ['U+000B', '\u000b'],
    ['U+000C', '\u000c'],
    ['U+000D', '\u000d'],
    ['U+0020', '\u0020'],
    ['U+00A0', '\u00a0'],
    ['U+1680', '\u1680'],
    ['U+2000', '\u2000'],
    ['U+2001', '\u2001'],
    ['U+2002', '\u2002'],
    ['U+2003', '\u2003'],
    ['U+2004', '\u2004'],
    ['U+2005', '\u2005'],
    ['U+2006', '\u2006'],
    ['U+2007', '\u2007'],
    ['U+2008', '\u2008'],
    ['U+2009', '\u2009'],
    ['U+200A', '\u200a'],
    ['U+2028', '\u2028'],
    ['U+2029', '\u2029'],
    ['U+202F', '\u202f'],
    ['U+205F', '\u205f'],
    ['U+3000', '\u3000'],
    ['U+FEFF', '\ufeff'],
  ])('trims ECMAScript whitespace %s at both ends', (_label, whitespace) => {
    expect(
      capture(() =>
        parseWarehouseBody({ name: `${whitespace}Склад${whitespace}` }),
      ),
    ).toEqual({ ok: true, value: { name: 'Склад' } });
  });

  it.each([
    ['a missing body', undefined],
    ['a missing name', {}],
    ['an empty name', { name: '' }],
    ['a whitespace-only name', { name: ' \t\r\n\u00a0\ufeff' }],
  ])('returns REQUIRED for %s', (_label, input) => {
    expectBadRequest(() => parseWarehouseBody(input), required);
  });

  it.each([
    ['101 ASCII code points', 'a'.repeat(101)],
    ['101 emoji code points', '😀'.repeat(101)],
    ['102 code points in 51 combining sequences', 'a\u0301'.repeat(51)],
  ])('returns NAME_TOO_LONG for %s', (_label, name) => {
    expectBadRequest(() => parseWarehouseBody({ name }), tooLong);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'Склад'],
    ['an empty string', ''],
    ['a number', 123],
    ['a boolean', true],
  ])('returns INVALID_REQUEST for a non-object body: %s', (_label, input) => {
    expectBadRequest(() => parseWarehouseBody(input), invalidRequest);
  });

  it.each([
    ['null', null],
    ['a number', 123],
    ['a boolean', true],
    ['an array', []],
    ['an object', {}],
  ])('returns INVALID_REQUEST for a non-string name: %s', (_label, name) => {
    expectBadRequest(() => parseWarehouseBody({ name }), invalidRequest);
  });

  it.each([
    ['ownerUuid', { name: 'Склад', ownerUuid: 'another-owner' }],
    ['uuid', { name: 'Склад', uuid: 'client-assigned-id' }],
    ['createdAt', { name: 'Склад', createdAt: '2026-01-01T00:00:00.000Z' }],
    ['an unknown field', { name: 'Склад', extra: true }],
  ])('returns INVALID_REQUEST rather than ignoring %s', (_label, input) => {
    expectBadRequest(() => parseWarehouseBody(input), invalidRequest);
  });

  it.each([
    ['at the beginning', '\u0000Склад'],
    ['in the middle', 'Основной\u0000склад'],
    ['at the end', 'Склад\u0000'],
    ['as the entire name', '\u0000'],
  ])('returns INVALID_REQUEST for U+0000 %s', (_label, name) => {
    expectBadRequest(() => parseWarehouseBody({ name }), invalidRequest);
  });
});

describe('parseWarehousePatchBody', () => {
  it.each(warehouseMapCases)(
    'accepts map-only PATCH with %s',
    (_label, map) => {
      expect(capture(() => parseWarehousePatchBody({ map }))).toEqual({
        ok: true,
        value: { map },
      });
    },
  );

  it('normalizes a name-only PATCH without adding map', () => {
    expect(
      capture(() => parseWarehousePatchBody({ name: ' Склад\n' })),
    ).toEqual({
      ok: true,
      value: { name: 'Склад' },
    });
  });

  it('accepts both fields without normalizing strings inside map', () => {
    const map = { name: '  preview\u0000  ' };
    expect(
      capture(() => parseWarehousePatchBody({ name: ' Склад\n', map })),
    ).toEqual({ ok: true, value: { name: 'Склад', map } });
  });

  it.each([
    ['missing body', undefined],
    ['empty object', {}],
    ['null body', null],
    ['array body', []],
    ['scalar body', false],
    ['ownerUuid', { map: {}, ownerUuid: 'another-owner' }],
    ['unknown field', { map: null, extra: true }],
    ['non-string name', { name: 123, map: {} }],
    ['NUL in name', { name: 'Склад\u0000', map: {} }],
  ])('returns INVALID_REQUEST for %s', (_label, input) => {
    expectBadRequest(() => parseWarehousePatchBody(input), invalidRequest);
  });

  it.each(['', ' \t\n'])(
    'rejects explicit empty name %j even with map',
    (name) => {
      expectBadRequest(
        () => parseWarehousePatchBody({ name, map: {} }),
        required,
      );
    },
  );

  it('rejects a name longer than 100 code points even with map', () => {
    expectBadRequest(
      () => parseWarehousePatchBody({ name: '😀'.repeat(101), map: null }),
      tooLong,
    );
  });
});

describe.each([
  ['create', parseWarehouseBody],
  ['PATCH', parseWarehousePatchBody],
] as const)('JSON compatibility of map on %s', (_label, parse) => {
  it('preserves arbitrary JSON keys including __proto__', () => {
    const map: unknown = JSON.parse(
      '{"__proto__":{"preview":true},"constructor":{"name":"x"}}',
    );
    expect(capture(() => parse({ name: 'Склад', map }))).toEqual({
      ok: true,
      value: { name: 'Склад', map },
    });
  });

  it.each([
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['positive infinity', Number.POSITIVE_INFINITY],
    ['negative infinity', Number.NEGATIVE_INFINITY],
    ['nested undefined', { nested: undefined }],
  ])('rejects non-JSON map: %s', (_case, map) => {
    expectBadRequest(() => parse({ name: 'Склад', map }), invalidRequest);
  });
});

describe('parseWarehouseUuid', () => {
  const canonical = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed6';

  it.each([
    ['lowercase', '7d7cc15c-4260-4dcb-94c5-58aa5b364ed6'],
    ['uppercase', '7D7CC15C-4260-4DCB-94C5-58AA5B364ED6'],
    ['mixed case', '7d7CC15c-4260-4DcB-94c5-58aA5b364Ed6'],
  ])('returns the canonical UUID for %s input', (_label, input) => {
    expect(capture(() => parseWarehouseUuid(input))).toEqual({
      ok: true,
      value: canonical,
    });
  });

  it.each([
    ['an empty string', ''],
    ['a short identifier', 'abc'],
    ['a non-hex character', '7d7cc15g-4260-4dcb-94c5-58aa5b364ed6'],
    ['missing separators', '7d7cc15c42604dcb94c558aa5b364ed6'],
    ['a truncated UUID', '7d7cc15c-4260-4dcb-94c5-58aa5b364ed'],
    ['an overlong UUID', '7d7cc15c-4260-4dcb-94c5-58aa5b364ed60'],
    ['outer whitespace', ' 7d7cc15c-4260-4dcb-94c5-58aa5b364ed6 '],
    ['a trailing newline', `${canonical}\n`],
    ['undefined', undefined],
    ['null', null],
    ['a number', 123],
    ['an array', []],
    ['an object', {}],
  ])('returns INVALID_REQUEST for %s', (_label, input) => {
    expectBadRequest(() => parseWarehouseUuid(input), invalidRequest);
  });
});
