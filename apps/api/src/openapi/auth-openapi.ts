import { z } from 'zod';

import {
  errorResponseByCode,
  loginRequestSchema,
  registerRequestSchema,
  userResponseSchema,
  type ErrorCode,
} from '@warehouse/contracts';

const jsonSchemaOptions = {
  target: 'openapi-3.0',
  io: 'input',
  unrepresentable: 'any',
} as const;

const errorSchemaNames: Record<ErrorCode, string> = {
  INVALID_REQUEST: 'ErrorInvalidRequest',
  VALIDATION_FAILED: 'ErrorValidationFailed',
  EMAIL_ALREADY_TAKEN: 'ErrorEmailAlreadyTaken',
  INVALID_CREDENTIALS: 'ErrorInvalidCredentials',
  UNAUTHENTICATED: 'ErrorUnauthenticated',
  CSRF_REJECTED: 'ErrorCsrfRejected',
  TOO_MANY_ATTEMPTS: 'ErrorTooManyAttempts',
  EMAIL_RATE_LIMITED: 'ErrorEmailRateLimited',
  REGISTRATION_RATE_LIMITED: 'ErrorRegistrationRateLimited',
  ROUTE_NOT_FOUND: 'ErrorRouteNotFound',
  METHOD_NOT_ALLOWED: 'ErrorMethodNotAllowed',
  SERVICE_UNAVAILABLE: 'ErrorServiceUnavailable',
  INTERNAL_ERROR: 'ErrorInternalError',
};

const errorResponseCodes = {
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
} as const satisfies Record<string, Record<string, readonly ErrorCode[]>>;

const cacheControlHeader = {
  description: 'Запрет кэширования ответа.',
  schema: { type: 'string', enum: ['no-store'] },
};

const setCookieHeader = (
  description: string,
  example: string,
): Record<string, unknown> => ({
  description,
  schema: { type: 'string' },
  example,
});

function schemaReference(name: string) {
  return { $ref: `#/components/schemas/${name}` };
}

function errorResponseSchema(codes: readonly ErrorCode[]) {
  const schemas = codes.map((code) => schemaReference(errorSchemaNames[code]));
  return schemas.length === 1 ? schemas[0] : { oneOf: schemas };
}

function jsonResponse(
  description: string,
  schema: Record<string, unknown>,
  headers: Record<string, unknown> = {},
) {
  return {
    description,
    headers: {
      'Cache-Control': cacheControlHeader,
      ...headers,
    },
    content: {
      'application/json': { schema },
    },
  };
}

function emptyResponse(
  description: string,
  headers: Record<string, unknown> = {},
) {
  return {
    description,
    headers: {
      'Cache-Control': cacheControlHeader,
      ...headers,
    },
  };
}

function errorResponses(
  bindings: Record<string, readonly ErrorCode[]>,
  allowedMethod: string,
) {
  return Object.fromEntries(
    Object.entries(bindings).map(([status, codes]) => {
      const headers: Record<string, unknown> = {};
      if (status === '429') {
        headers['Retry-After'] = {
          description: 'Количество секунд до следующей допустимой попытки.',
          schema: { type: 'integer', minimum: 0 },
          example: 60,
        };
      }
      if (status === '405') {
        headers.Allow = {
          description: 'Методы, поддерживаемые адресом.',
          schema: { type: 'string' },
          example: allowedMethod,
        };
      }
      return [
        status,
        jsonResponse(
          `Ответ с ошибкой ${codes.join(' или ')}.`,
          errorResponseSchema(codes),
          headers,
        ),
      ];
    }),
  );
}

function operationDescription(text: string) {
  return `${text}\n\nЭто описание контракта; HTTP-обработчик ещё не реализован.`;
}

function contractOperation(
  description: string,
  responses: Record<string, unknown>,
  requestSchemaName?: string,
  secured = false,
) {
  return {
    description: operationDescription(description),
    'x-implementation-status': 'not-implemented',
    ...(requestSchemaName === undefined
      ? {}
      : {
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: schemaReference(requestSchemaName),
              },
            },
          },
        }),
    ...(secured ? { security: [{ cookieAuth: [] }] } : {}),
    responses,
  };
}

const registerSuccess = jsonResponse(
  'Пользователь создан; возвращается объект пользователя.',
  schemaReference('UserResponse'),
  {
    'Set-Cookie': setCookieHeader(
      'Установка cookie сессии.',
      'warehouse_session=example-session; HttpOnly; Path=/; Max-Age=86400; SameSite=Lax; Secure',
    ),
  },
);

const loginSuccess = jsonResponse(
  'Вход выполнен; возвращается объект пользователя.',
  schemaReference('UserResponse'),
  {
    'Set-Cookie': setCookieHeader(
      'Установка cookie сессии.',
      'warehouse_session=example-session; HttpOnly; Path=/; Max-Age=86400; SameSite=Lax; Secure',
    ),
  },
);

const currentSuccess = jsonResponse(
  'Возвращается текущий пользователь; cookie перевыдаётся, а Max-Age равен меньшему из остатков срока неактивности и абсолютного срока.',
  schemaReference('UserResponse'),
  {
    'Set-Cookie': setCookieHeader(
      'Cookie перевыдаётся. Max-Age равен меньшему из остатков срока неактивности и абсолютного срока.',
      'warehouse_session=example-session; HttpOnly; Path=/; Max-Age=3600; SameSite=Lax; Secure',
    ),
  },
);

const logoutSuccess = emptyResponse(
  'Выход выполнен; тело ответа отсутствует.',
  {
    'Set-Cookie': setCookieHeader(
      'Cookie сессии сбрасывается пустым значением.',
      'warehouse_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax; Secure',
    ),
  },
);

const componentsSchemas = {
  RegisterRequest: z.toJSONSchema(registerRequestSchema, jsonSchemaOptions),
  LoginRequest: z.toJSONSchema(loginRequestSchema, jsonSchemaOptions),
  UserResponse: z.toJSONSchema(userResponseSchema, jsonSchemaOptions),
  ...Object.fromEntries(
    Object.entries(errorResponseByCode).map(([code, schema]) => [
      errorSchemaNames[code as ErrorCode],
      z.toJSONSchema(schema, jsonSchemaOptions),
    ]),
  ),
};

export const authOpenApiDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Warehouse API — Authentication Contract',
    version: '1.0.0',
    description:
      'Документация согласованного контракта авторизации. Операции пока не реализованы.',
  },
  paths: {
    '/auth/register': {
      post: contractOperation(
        'Создаёт пользователя и устанавливает cookie сессии.',
        {
          '201': registerSuccess,
          ...errorResponses(errorResponseCodes.register, 'POST'),
        },
        'RegisterRequest',
      ),
    },
    '/auth/login': {
      post: contractOperation(
        'Проверяет учётные данные и устанавливает cookie сессии.',
        {
          '200': loginSuccess,
          ...errorResponses(errorResponseCodes.login, 'POST'),
        },
        'LoginRequest',
      ),
    },
    '/auth/logout': {
      post: contractOperation('Завершает текущую сессию и сбрасывает cookie.', {
        '204': logoutSuccess,
        ...errorResponses(errorResponseCodes.logout, 'POST'),
      }),
    },
    '/users/current': {
      get: contractOperation(
        'Возвращает пользователя текущей сессии.',
        {
          '200': currentSuccess,
          ...errorResponses(errorResponseCodes.current, 'GET'),
        },
        undefined,
        true,
      ),
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'warehouse_session',
        description: 'Имя cookie сессии задаётся конфигурацией API.',
      },
    },
    schemas: componentsSchemas,
  },
};
