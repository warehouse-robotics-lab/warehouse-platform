import { execFileSync } from 'node:child_process';

import { z } from 'zod';

import {
  errorResponseByCode,
  loginRequestSchema,
  registerRequestSchema,
  userResponseSchema,
  type ErrorCode,
} from '@warehouse/contracts';

import { authOpenApiDocument } from './auth-openapi';

type JsonObject = Record<string, unknown>;

const jsonSchemaOptions = {
  target: 'openapi-3.0',
  io: 'input',
  unrepresentable: 'any',
} as const;

const operations = {
  register: { path: '/auth/register', method: 'post' },
  login: { path: '/auth/login', method: 'post' },
  logout: { path: '/auth/logout', method: 'post' },
  current: { path: '/users/current', method: 'get' },
} as const;

type OperationName = keyof typeof operations;

const successStatuses: Record<OperationName, string> = {
  register: '201',
  login: '200',
  logout: '204',
  current: '200',
};

const errorBindings: Record<
  OperationName,
  Record<string, readonly ErrorCode[]>
> = {
  register: {
    '400': ['INVALID_REQUEST', 'VALIDATION_FAILED'],
    '403': ['CSRF_REJECTED'],
    '404': ['ROUTE_NOT_FOUND'],
    '405': ['METHOD_NOT_ALLOWED'],
    '409': ['EMAIL_ALREADY_TAKEN'],
    '429': ['REGISTRATION_RATE_LIMITED'],
    '500': ['INTERNAL_ERROR'],
    '503': ['SERVICE_UNAVAILABLE'],
  },
  login: {
    '400': ['INVALID_REQUEST', 'VALIDATION_FAILED'],
    '401': ['INVALID_CREDENTIALS'],
    '403': ['CSRF_REJECTED'],
    '404': ['ROUTE_NOT_FOUND'],
    '405': ['METHOD_NOT_ALLOWED'],
    '429': ['TOO_MANY_ATTEMPTS', 'EMAIL_RATE_LIMITED'],
    '500': ['INTERNAL_ERROR'],
    '503': ['SERVICE_UNAVAILABLE'],
  },
  logout: {
    '403': ['CSRF_REJECTED'],
    '404': ['ROUTE_NOT_FOUND'],
    '405': ['METHOD_NOT_ALLOWED'],
    '500': ['INTERNAL_ERROR'],
    '503': ['SERVICE_UNAVAILABLE'],
  },
  current: {
    '401': ['UNAUTHENTICATED'],
    '404': ['ROUTE_NOT_FOUND'],
    '405': ['METHOD_NOT_ALLOWED'],
    '500': ['INTERNAL_ERROR'],
    '503': ['SERVICE_UNAVAILABLE'],
  },
};

function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as JsonObject)[key];
  }
  return current;
}

function resolveSchema(schema: unknown): unknown {
  const ref = at(schema, '$ref');
  if (typeof ref !== 'string') {
    return schema;
  }
  const name = ref.split('/').pop() ?? '';
  return at(authOpenApiDocument, 'components', 'schemas', name);
}

function operation(name: OperationName): unknown {
  const { path, method } = operations[name];
  return at(authOpenApiDocument, 'paths', path, method);
}

function response(name: OperationName, status: string): unknown {
  return at(operation(name), 'responses', status);
}

function responseSchema(name: OperationName, status: string): unknown {
  return resolveSchema(
    at(response(name, status), 'content', 'application/json', 'schema'),
  );
}

function requestSchema(name: OperationName): unknown {
  return resolveSchema(
    at(operation(name), 'requestBody', 'content', 'application/json', 'schema'),
  );
}

function codeSchema(code: ErrorCode): unknown {
  return z.toJSONSchema(errorResponseByCode[code], jsonSchemaOptions);
}

function expectedStatuses(name: OperationName): string[] {
  return [successStatuses[name], ...Object.keys(errorBindings[name])].sort();
}

function verifyErrorBinding(
  name: OperationName,
  status: string,
  codes: readonly ErrorCode[],
): void {
  const schema = at(
    response(name, status),
    'content',
    'application/json',
    'schema',
  );
  if (codes.length === 1) {
    expect(resolveSchema(schema)).toEqual(codeSchema(codes[0]));
    return;
  }
  const variants = at(schema, 'oneOf');
  expect(Array.isArray(variants)).toBe(true);
  expect((variants as unknown[]).map(resolveSchema)).toEqual(
    codes.map(codeSchema),
  );
}

describe('auth OpenAPI document', () => {
  it('documents exactly the four auth paths and methods', () => {
    expect(
      Object.keys(at(authOpenApiDocument, 'paths') as JsonObject).sort(),
    ).toEqual([
      '/auth/login',
      '/auth/logout',
      '/auth/register',
      '/users/current',
    ]);
    for (const { path, method } of Object.values(operations)) {
      expect(
        Object.keys(at(authOpenApiDocument, 'paths', path) as JsonObject),
      ).toEqual([method]);
    }
  });

  it('uses the request schemas from @warehouse/contracts', () => {
    expect(requestSchema('register')).toEqual(
      z.toJSONSchema(registerRequestSchema, jsonSchemaOptions),
    );
    expect(requestSchema('login')).toEqual(
      z.toJSONSchema(loginRequestSchema, jsonSchemaOptions),
    );
  });

  it('uses the success response schema from @warehouse/contracts', () => {
    const expected = z.toJSONSchema(userResponseSchema, jsonSchemaOptions);
    expect(responseSchema('register', '201')).toEqual(expected);
    expect(responseSchema('login', '200')).toEqual(expected);
    expect(responseSchema('current', '200')).toEqual(expected);
  });

  it('uses the error response schemas from @warehouse/contracts', () => {
    for (const [name, statuses] of Object.entries(errorBindings)) {
      for (const [status, codes] of Object.entries(statuses)) {
        verifyErrorBinding(name as OperationName, status, codes);
      }
    }
  });

  it('documents logout without a request body', () => {
    expect(at(operation('logout'), 'requestBody')).toBeUndefined();
    expect(at(response('logout', '204'), 'content')).toBeUndefined();
  });

  it('documents all register responses', () => {
    expect(
      Object.keys(at(operation('register'), 'responses') as JsonObject).sort(),
    ).toEqual(expectedStatuses('register'));
  });

  it('documents all login responses', () => {
    expect(
      Object.keys(at(operation('login'), 'responses') as JsonObject).sort(),
    ).toEqual(expectedStatuses('login'));
  });

  it('documents all logout responses', () => {
    expect(
      Object.keys(at(operation('logout'), 'responses') as JsonObject).sort(),
    ).toEqual(expectedStatuses('logout'));
  });

  it('documents all current user responses', () => {
    expect(
      Object.keys(at(operation('current'), 'responses') as JsonObject).sort(),
    ).toEqual(expectedStatuses('current'));
  });

  it('adds Cache-Control no-store to every response', () => {
    for (const name of Object.keys(operations) as OperationName[]) {
      const responses = at(operation(name), 'responses') as JsonObject;
      for (const status of Object.keys(responses)) {
        const header = at(responses[status], 'headers', 'Cache-Control');
        expect(header).toBeDefined();
        expect(at(header, 'schema', 'enum')).toEqual(['no-store']);
      }
    }
  });

  it('adds Retry-After to 429 responses', () => {
    for (const name of ['register', 'login'] as OperationName[]) {
      const header = at(response(name, '429'), 'headers', 'Retry-After');
      expect(header).toBeDefined();
      expect(at(header, 'schema', 'type')).toBe('integer');
    }
  });

  it('adds Allow to 405 responses', () => {
    for (const name of Object.keys(operations) as OperationName[]) {
      const header = at(response(name, '405'), 'headers', 'Allow');
      expect(header).toBeDefined();
      expect(at(header, 'schema', 'type')).toBe('string');
      expect(at(header, 'example')).toBe(operations[name].method.toUpperCase());
    }
  });

  it('sets the session cookie on register and login', () => {
    for (const [name, status] of [
      ['register', '201'],
      ['login', '200'],
    ] as const) {
      const header = at(response(name, status), 'headers', 'Set-Cookie');
      expect(header).toBeDefined();
      expect(String(at(header, 'example'))).toMatch(/^warehouse_session=[^;]/);
    }
  });

  it('requires cookie authentication for GET /users/current', () => {
    expect(
      at(authOpenApiDocument, 'components', 'securitySchemes', 'cookieAuth'),
    ).toEqual(
      expect.objectContaining({
        type: 'apiKey',
        in: 'cookie',
        name: 'warehouse_session',
      }),
    );
    expect(
      Object.keys(
        at(authOpenApiDocument, 'components', 'securitySchemes') as JsonObject,
      ),
    ).toEqual(['cookieAuth']);
    expect(at(operation('current'), 'security')).toEqual([{ cookieAuth: [] }]);
  });

  it('reissues the cookie on GET /users/current', () => {
    const header = at(response('current', '200'), 'headers', 'Set-Cookie');
    expect(header).toBeDefined();
    const description = String(at(header, 'description'));
    expect(description).toMatch(/меньш[\p{L}]* из остатков/iu);
    expect(description).toMatch(/неактивност/i);
    expect(description).toMatch(/абсолют/i);
    const example = String(at(header, 'example'));
    expect(example).toMatch(/^warehouse_session=[^;]/);
    expect(example).toMatch(/Max-Age=\d+/);
  });

  it('resets the cookie on logout 204', () => {
    const header = at(response('logout', '204'), 'headers', 'Set-Cookie');
    expect(header).toBeDefined();
    const example = String(at(header, 'example'));
    expect(example).toMatch(/^warehouse_session=;/);
    expect(example).toMatch(/Max-Age=0(?:;|$)/);
  });

  it('does not reset the cookie on logout 503', () => {
    expect(
      at(response('logout', '503'), 'headers', 'Set-Cookie'),
    ).toBeUndefined();
  });

  it('describes normalization instead of raw minLength and maxLength', () => {
    for (const schema of [requestSchema('register'), requestSchema('login')]) {
      const email = at(schema, 'properties', 'email');
      expect(at(email, 'minLength')).toBeUndefined();
      expect(at(email, 'maxLength')).toBeUndefined();
      expect(String(at(email, 'description'))).toMatch(/нормализ/i);
      expect(String(at(email, 'description'))).toContain('254');
    }
    const name = at(requestSchema('register'), 'properties', 'name');
    expect(at(name, 'minLength')).toBeUndefined();
    expect(at(name, 'maxLength')).toBeUndefined();
    expect(String(at(name, 'description'))).toMatch(/пробел/i);
    expect(String(at(name, 'description'))).toContain('64');
  });

  it('uses singular examples compatible with OpenAPI 3.0 Schema Objects', () => {
    const registerProperties = at(
      requestSchema('register'),
      'properties',
    ) as JsonObject;
    const loginProperties = at(
      requestSchema('login'),
      'properties',
    ) as JsonObject;

    expect(at(registerProperties.email, 'example')).toBe('user@example.com');
    expect(at(registerProperties.email, 'examples')).toBeUndefined();
    expect(at(registerProperties.password, 'example')).toBe('Ab1!defg');
    expect(at(registerProperties.password, 'examples')).toBeUndefined();
    expect(at(loginProperties.password, 'example')).toBe('Ab1!defg');
    expect(at(loginProperties.password, 'examples')).toBeUndefined();
    expect(at(registerProperties.name, 'example')).toBe('Иван Петров');
    expect(at(registerProperties.name, 'examples')).toBeUndefined();
  });

  it('binds register 409 to EMAIL_ALREADY_TAKEN with the exact body', () => {
    verifyErrorBinding('register', '409', ['EMAIL_ALREADY_TAKEN']);
    const schema = responseSchema('register', '409');
    expect(at(schema, 'required')).toEqual(
      expect.arrayContaining(['code', 'message', 'fields']),
    );
    expect(JSON.stringify(schema)).toContain('EMAIL_ALREADY_TAKEN');
  });

  it('binds register and login 400 to INVALID_REQUEST and VALIDATION_FAILED', () => {
    verifyErrorBinding('register', '400', [
      'INVALID_REQUEST',
      'VALIDATION_FAILED',
    ]);
    verifyErrorBinding('login', '400', [
      'INVALID_REQUEST',
      'VALIDATION_FAILED',
    ]);
  });

  it('binds login 429 to TOO_MANY_ATTEMPTS and EMAIL_RATE_LIMITED', () => {
    verifyErrorBinding('login', '429', [
      'TOO_MANY_ATTEMPTS',
      'EMAIL_RATE_LIMITED',
    ]);
  });

  it('does not allow fields for codes that forbid them', () => {
    const codesWithoutFields: ErrorCode[] = [
      'INVALID_REQUEST',
      'INVALID_CREDENTIALS',
      'UNAUTHENTICATED',
      'CSRF_REJECTED',
      'TOO_MANY_ATTEMPTS',
      'EMAIL_RATE_LIMITED',
      'REGISTRATION_RATE_LIMITED',
      'ROUTE_NOT_FOUND',
      'METHOD_NOT_ALLOWED',
      'SERVICE_UNAVAILABLE',
      'INTERNAL_ERROR',
    ];
    for (const code of codesWithoutFields) {
      expect(at(codeSchema(code), 'properties', 'fields')).toBeUndefined();
    }
  });

  it('keeps password, hash and session id out of the user object', () => {
    const successSchema = responseSchema('current', '200');
    expect(
      Object.keys(at(successSchema, 'properties') as JsonObject).sort(),
    ).toEqual(['user']);
    const user = at(successSchema, 'properties', 'user');
    expect(Object.keys(at(user, 'properties') as JsonObject).sort()).toEqual([
      'createdAt',
      'email',
      'name',
      'uuid',
    ]);
  });

  it('shows createdAt with Z in the example', () => {
    const createdAt = at(
      responseSchema('register', '201'),
      'properties',
      'user',
      'properties',
      'createdAt',
    );
    expect(String(at(createdAt, 'example'))).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/,
    );
  });

  it('marks operations as contract-only', () => {
    for (const name of Object.keys(operations) as OperationName[]) {
      const operationDocument = operation(name);
      expect(at(operationDocument, 'x-implementation-status')).toBe(
        'not-implemented',
      );
      expect(String(at(operationDocument, 'description'))).toMatch(/контракт/i);
    }
  });

  it('generates component schemas from the Zod contracts', () => {
    const expectedSchemas = [
      z.toJSONSchema(registerRequestSchema, jsonSchemaOptions),
      z.toJSONSchema(loginRequestSchema, jsonSchemaOptions),
      z.toJSONSchema(userResponseSchema, jsonSchemaOptions),
      ...Object.values(errorResponseByCode).map((schema) =>
        z.toJSONSchema(schema, jsonSchemaOptions),
      ),
    ];
    const components = Object.values(
      at(authOpenApiDocument, 'components', 'schemas') as JsonObject,
    );
    for (const schema of expectedSchemas) {
      expect(components).toContainEqual(schema);
    }
  });

  it('validates the generated document as OpenAPI 3.0', () => {
    const validationScript = [
      'import SwaggerParser from "@apidevtools/swagger-parser";',
      'let input = "";',
      'for await (const chunk of process.stdin) input += chunk;',
      'await SwaggerParser.validate(JSON.parse(input));',
    ].join('\n');

    const output = execFileSync(
      process.execPath,
      ['--input-type=module', '-e', validationScript],
      {
        input: JSON.stringify(authOpenApiDocument),
        encoding: 'utf8',
      },
    );

    expect(output).toBe('');
  });
});
