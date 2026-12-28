import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { z } from 'zod';
import {
  sessionCookieName,
  trustedOrigin,
  untrustedOrigin,
} from './fixtures/warehouse-origins';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import type { WarehouseMap } from '../src/warehouses/warehouse-validation';
import { warehouseMapCases } from './fixtures/warehouse-map';

type PublicWarehouse = {
  uuid: string;
  name: string;
  map: WarehouseMap;
  createdAt: string;
  updatedAt: string;
};

const timestamp = z.iso.datetime({ offset: true });
const uuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed5';

async function startApp() {
  if (
    !process.env.TEST_DATABASE_URL ||
    process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL
  ) {
    throw new Error('Warehouse e2e requires the isolated test database.');
  }
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
}

const mapCases: Array<[string, WarehouseMap]> = [
  ...warehouseMapCases,
  [
    'own __proto__ keys at the root and inside an array',
    { ['__proto__']: { preview: true }, layers: [{ ['__proto__']: 'floor' }] },
  ],
];

function expectCredentials(test: request.Test) {
  return test
    .expect('Access-Control-Allow-Origin', trustedOrigin)
    .expect('Access-Control-Allow-Credentials', 'true');
}

function expectWebCors(test: request.Test) {
  return expectCredentials(test).expect(
    'Access-Control-Expose-Headers',
    'Retry-After',
  );
}

// All actual warehouse requests from the Web client, including error responses.
function expectWarehouseHeaders(test: request.Test) {
  return expectWebCors(test.expect('Cache-Control', 'no-store'));
}

function expectResponse(test: request.Test, status: number) {
  return expectWarehouseHeaders(test.expect(status));
}

function headerValues(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);
}

const invalidRequest = {
  code: 'INVALID_REQUEST',
  message: 'Некорректный запрос',
};
const notFound = {
  code: 'WAREHOUSE_NOT_FOUND',
  message: 'Склад не найден',
};
const routeNotFound = { code: 'ROUTE_NOT_FOUND', message: 'Маршрут не найден' };
const methodNotAllowed = {
  code: 'METHOD_NOT_ALLOWED',
  message: 'Метод не поддерживается',
};
const csrfRejected = {
  code: 'CSRF_REJECTED',
  message: 'Источник запроса недопустим',
};
const unauthenticated = { code: 'UNAUTHENTICATED', message: 'Требуется вход' };
const unavailable = {
  code: 'SERVICE_UNAVAILABLE',
  message: 'Сервис временно недоступен. Повторите позже.',
};

function nameError(code: 'REQUIRED' | 'NAME_TOO_LONG') {
  return {
    code: 'VALIDATION_FAILED',
    message: 'Проверьте поля формы',
    fields: { name: [code] },
  };
}

async function expectError(test: request.Test, status: number, error: object) {
  const response = await expectResponse(test, status);
  expect(response.body).toStrictEqual(error);
  return response;
}

// Supertest treats send(null) as an absent body. Send literal JSON null on the wire.
function sendBody(test: request.Test, body: unknown) {
  return body === undefined
    ? test
    : test.type('json').send(JSON.stringify(body));
}

// Send an unfinished object verbatim. JSON.stringify would make it valid JSON.
function sendMalformedJson(test: request.Test) {
  return test.type('json').send('{"name":');
}

async function createWarehouse(
  client: request.Agent,
  name: string,
  map?: WarehouseMap,
): Promise<PublicWarehouse> {
  const body = map === undefined ? { name } : { name, map };
  const response = await expectResponse(
    client.post('/warehouses').send(body),
    201,
  );
  const { warehouse } = response.body as { warehouse: PublicWarehouse };
  const { uuid, createdAt, updatedAt } = warehouse;
  expect(uuid).toBe(z.uuid().parse(uuid).toLowerCase());
  timestamp.parse(createdAt);
  timestamp.parse(updatedAt);
  expect(response.body).toStrictEqual({
    warehouse: {
      uuid,
      name: name.trim(),
      map: map === undefined ? {} : map,
      createdAt,
      updatedAt,
    },
  });
  return warehouse;
}

async function expectList(
  client: request.Agent,
  warehouses: PublicWarehouse[],
) {
  const response = await expectResponse(client.get('/warehouses'), 200);
  expect(response.body).toStrictEqual({ warehouses });
}

async function expectGet(
  client: request.Agent,
  warehouse: PublicWarehouse,
  uuid = warehouse.uuid,
) {
  const response = await expectResponse(client.get(`/warehouses/${uuid}`), 200);
  expect(response.body).toStrictEqual({ warehouse });
}

// No registration, cookie or session fixture is needed for these requests.
describe('Warehouses without a session (e2e)', () => {
  let app: INestApplication<App>;
  let client: request.Agent;
  const item = `/warehouses/${uuid}`;
  const invalidPath = '/warehouses/abc';
  const badBody = { name: 123 };

  beforeAll(async () => {
    app = await startApp();
    client = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  async function expectWithoutCors(
    test: request.Test,
    status: number,
    error: object,
  ) {
    const response = await test
      .expect(status)
      .expect('Cache-Control', 'no-store');
    expect(response.body).toStrictEqual(error);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    return response;
  }

  it.each([untrustedOrigin, trustedOrigin])(
    'rejects an unknown route before checking %s or parsing malformed JSON',
    async (origin) => {
      const test = sendMalformedJson(
        client.post('/unknown').set('Origin', origin),
      ).expect(404);
      if (origin === trustedOrigin) expectWebCors(test);
      const response = await test;
      expect(response.body).toStrictEqual(routeNotFound);
    },
  );

  it.each([untrustedOrigin, trustedOrigin])(
    'rejects PUT before checking %s, session or malformed JSON',
    async (origin) => {
      const test = sendMalformedJson(client.put(item).set('Origin', origin));
      const response =
        origin === trustedOrigin
          ? await expectError(test, 405, methodNotAllowed)
          : await expectWithoutCors(test, 405, methodNotAllowed);
      const allowed = headerValues(response.headers.allow);
      expect(allowed).toEqual(
        expect.arrayContaining(['GET', 'PATCH', 'DELETE']),
      );
      expect(allowed).not.toContain('PUT');
      expect(allowed).not.toContain('POST');
    },
  );

  it.each(['post', 'patch', 'delete'] as const)(
    'checks the source before session and data on %s',
    async (method) => {
      const test = client[method](
        method === 'post' ? '/warehouses' : invalidPath,
      ).set('Origin', untrustedOrigin);
      if (method !== 'delete') test.send(badBody);
      await expectWithoutCors(test, 403, csrfRejected);
    },
  );

  it.each(['post', 'patch'] as const)(
    'rejects an untrusted source before parsing malformed JSON on %s',
    async (method) => {
      const path = method === 'post' ? '/warehouses' : item;
      await expectWithoutCors(
        sendMalformedJson(client[method](path).set('Origin', untrustedOrigin)),
        403,
        csrfRejected,
      );
    },
  );

  it.each(['post', 'patch'] as const)(
    'requires a session before parsing malformed JSON on %s',
    async (method) => {
      const path = method === 'post' ? '/warehouses' : item;
      await expectError(
        sendMalformedJson(client[method](path).set('Origin', trustedOrigin)),
        401,
        unauthenticated,
      );
    },
  );

  it.each([
    ['missing source', {}],
    ['null Origin', { Origin: 'null' }],
    ['untrusted Referer', { Referer: `${untrustedOrigin}/page` }],
    [
      'untrusted Origin with trusted Referer',
      { Origin: untrustedOrigin, Referer: `${trustedOrigin}/page` },
    ],
  ] as const)('rejects PATCH with %s', async (_, headers) => {
    await expectWithoutCors(
      client.patch(item).set(headers).send(badBody),
      403,
      csrfRejected,
    );
  });

  it('uses a trusted Referer for CSRF only when Origin is absent', async () => {
    await expectWithoutCors(
      client.patch(item).set('Referer', `${trustedOrigin}/page`).send(badBody),
      401,
      unauthenticated,
    );
  });

  it('uses a trusted Origin even when Referer is untrusted', async () => {
    await expectError(
      client
        .patch(item)
        .set('Origin', trustedOrigin)
        .set('Referer', `${untrustedOrigin}/page`)
        .send(badBody),
      401,
      unauthenticated,
    );
  });

  it('does not require a trusted source for GET', async () => {
    await expectWithoutCors(
      client.get(invalidPath).set('Origin', untrustedOrigin),
      401,
      unauthenticated,
    );
  });

  it.each([
    ['get', '/warehouses'],
    ['get', invalidPath],
    ['post', '/warehouses'],
    ['patch', item],
    ['patch', invalidPath],
    ['delete', invalidPath],
  ] as const)(
    'requires a session before validating %s %s',
    async (method, path) => {
      const test = client[method](path).set('Origin', trustedOrigin);
      if (method === 'post' || method === 'patch') test.send(badBody);
      await expectError(test, 401, unauthenticated);
    },
  );

  function preflight(path: string, method: string) {
    return client
      .options(path)
      .set('Access-Control-Request-Method', method)
      .set('Access-Control-Request-Headers', 'content-type');
  }

  it.each([
    ['/warehouses', 'GET'],
    ['/warehouses', 'POST'],
    [item, 'GET'],
    [invalidPath, 'PATCH'],
    [item, 'DELETE'],
  ])(
    'allows trusted OPTIONS %s for %s before session or UUID checks',
    async (path, method) => {
      const test = preflight(path, method).set('Origin', trustedOrigin);
      const response = await expectCredentials(test.expect(204))
        .expect('Cache-Control', 'no-store')
        .expect('');
      expect(
        headerValues(response.headers['access-control-allow-methods']),
      ).toContain(method);
      expect(
        headerValues(response.headers['access-control-allow-headers']).map(
          (h) => h.toLowerCase(),
        ),
      ).toContain('content-type');
    },
  );

  it.each([
    ['untrusted Origin', { Origin: untrustedOrigin }],
    ['null Origin', { Origin: 'null' }],
    ['no Origin', {}],
    ['Referer alone', { Referer: `${trustedOrigin}/page` }],
  ] as const)('rejects OPTIONS with %s', async (_, headers) => {
    await expectWithoutCors(
      preflight(item, 'PATCH').set(headers),
      403,
      csrfRejected,
    );
  });

  it.each([trustedOrigin, untrustedOrigin])(
    'rejects preflight on an unknown route for %s',
    async (origin) => {
      const test = preflight('/unknown', 'POST')
        .set('Origin', origin)
        .expect(404);
      if (origin === trustedOrigin) expectCredentials(test);
      const response = await test;
      expect(response.body).toStrictEqual(routeNotFound);
    },
  );
});

// Enable with the supported A/B session fixture from #40 (task 2.1).
// A 404 from /auth/register is not a red test of the warehouse routes.
describe.skip('Warehouses (e2e, waiting for #40 sessions)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let a: request.Agent;
  let b: request.Agent;
  const owners: string[] = [];

  async function register(name: string) {
    const client = request.agent(app.getHttpServer());
    client.set('Origin', trustedOrigin);
    const response = await client
      .post('/auth/register')
      .send({
        name,
        email: `warehouse-${randomUUID()}@example.com`,
        password: 'Ab1!defg',
      })
      .expect(201);
    const { user } = response.body as { user: { uuid: string } };
    owners.push(z.uuid().parse(user.uuid));
    const attributes = response
      .get('Set-Cookie')
      ?.find((cookie) => cookie.startsWith(`${sessionCookieName}=`))
      ?.split(';')
      .slice(1)
      .map((attribute) => attribute.trim().toLowerCase());
    expect(attributes).toContain('httponly');
    expect(attributes).toContain('path=/');
    expect(attributes).not.toContain('secure');
    return client;
  }

  beforeAll(async () => {
    app = await startApp();
    prisma = app.get(PrismaService);
    a = await register('Анна');
    b = await register('Борис');
    expect(owners[0]).not.toBe(owners[1]);
  });

  afterEach(async () => {
    if (owners.length) {
      await prisma.warehouse.deleteMany({
        where: { ownerUuid: { in: owners } },
      });
    }
  });

  afterAll(async () => {
    try {
      if (owners.length) {
        await prisma.user.deleteMany({ where: { uuid: { in: owners } } });
      }
    } finally {
      await app?.close();
    }
  });

  it('isolates both lists, allows duplicate names and deletes without a body', async () => {
    const foreign = await createWarehouse(b, 'Основной склад', {
      private: true,
    });
    await expectList(a, []);
    const first = await createWarehouse(a, '  Основной склад  ');
    await expectGet(a, first);
    await expectList(a, [first]);
    const second = await createWarehouse(a, 'Основной склад');
    expect(second.uuid).not.toBe(first.uuid);
    await expectList(b, [foreign]);

    await expectResponse(a.delete(`/warehouses/${first.uuid}`), 204).expect('');
    await expectList(a, [second]);
    await expectGet(b, foreign);
    await expectList(b, [foreign]);
  });

  // Fixed instants make both ordering and PATCH checks independent of clock resolution.
  async function seed(uuid: string, time: string): Promise<PublicWarehouse> {
    const name = 'Основной склад';
    const map = { old: 1 };
    await prisma.warehouse.create({
      data: {
        uuid,
        name,
        map,
        ownerUuid: owners[0],
        createdAt: time,
        updatedAt: time,
      },
    });
    return { uuid, name, map, createdAt: time, updatedAt: time };
  }

  const time = '2026-01-02T00:00:00.000Z';

  it('validates UUID before the empty name can produce a field error', async () => {
    await expectError(
      a.patch('/warehouses/abc').send({ name: '' }),
      400,
      invalidRequest,
    );
  });

  it('validates the body before looking up a foreign or missing warehouse', async () => {
    const foreign = await createWarehouse(b, 'Склад Бориса');
    for (const id of [foreign.uuid, randomUUID()]) {
      await expectError(
        a.patch(`/warehouses/${id}`).send({ name: 123 }),
        400,
        invalidRequest,
      );
      await expectGet(b, foreign);
    }
  });

  // Requires the #40 fixture to interrupt Redis reads after issuing a real cookie.
  it.skip('returns 503 before UUID and body validation when the session store is down', async () => {
    await expectError(a.get('/warehouses'), 503, unavailable);
    await expectError(
      a.patch('/warehouses/abc').send({ name: 123 }),
      503,
      unavailable,
    );
    await expectError(
      a.patch(`/warehouses/${uuid}`).send({ name: 123 }),
      503,
      unavailable,
    );
    await expectError(
      sendMalformedJson(a.patch(`/warehouses/${uuid}`)),
      503,
      unavailable,
    );
  });

  it('orders by createdAt DESC then uuid DESC and accepts uppercase UUIDs', async () => {
    const older = await seed(
      '7d7cc15c-4260-4dcb-94c5-58aa5b364ed7',
      '2026-01-01T00:00:00.000Z',
    );
    const lower = await seed(uuid, time);
    const higher = await seed('7d7cc15c-4260-4dcb-94c5-58aa5b364ed6', time);
    await expectGet(a, lower, lower.uuid.toUpperCase());
    await expectList(a, [higher, lower, older]);
    await expectList(b, []);
  });

  it.each(mapCases)('persists %s on POST, GET and list', async (_, map) => {
    const created = await createWarehouse(a, 'Склад', map);
    await expectGet(a, created);
    await expectList(a, [created]);
  });

  function expectUpdatedWarehouse(
    response: request.Response,
    original: PublicWarehouse,
    expected: Pick<PublicWarehouse, 'name' | 'map'>,
  ) {
    const { warehouse } = response.body as { warehouse: PublicWarehouse };
    const updatedAt = timestamp.parse(warehouse.updatedAt);
    expect(Date.parse(updatedAt)).toBeGreaterThan(
      Date.parse(original.updatedAt),
    );
    const updated = { ...original, ...expected, updatedAt };
    expect(response.body).toStrictEqual({ warehouse: updated });
    return updated;
  }

  async function expectPatch(
    changes: { name?: string; map?: WarehouseMap },
    expected: Pick<PublicWarehouse, 'name' | 'map'>,
  ) {
    const original = await seed(uuid, time);
    const response = await expectResponse(
      a.patch(`/warehouses/${uuid}`).send(changes),
      200,
    );
    const updated = expectUpdatedWarehouse(response, original, expected);
    await expectGet(a, updated);
    await expectList(a, [updated]);
  }

  it.each(mapCases)(
    'replaces the entire map with %s and keeps the name',
    async (_, map) => {
      await expectPatch({ map }, { name: 'Основной склад', map });
    },
  );

  it('renames without changing the map', async () => {
    await expectPatch(
      { name: '  Новый склад  ' },
      { name: 'Новый склад', map: { old: 1 } },
    );
  });

  it('updates both fields together', async () => {
    await expectPatch(
      { name: 'Склад', map: { new: 2 } },
      { name: 'Склад', map: { new: 2 } },
    );
  });

  describe('concurrent requests by the same owner', () => {
    const path = `/warehouses/${uuid}`;

    async function expectDeleted() {
      await expectError(a.get(path), 404, notFound);
      await expectList(a, []);
    }

    it('allows exactly one of two concurrent DELETE requests to succeed', async () => {
      await seed(uuid, time);
      const responses = await Promise.all([
        expectWarehouseHeaders(a.delete(path)),
        expectWarehouseHeaders(a.delete(path)),
      ]);

      const [deleted, missing] = responses.sort((x, y) => x.status - y.status);
      expect(deleted.status).toBe(204);
      expect(deleted.text).toBe('');
      expect(missing.status).toBe(404);
      expect(missing.body).toStrictEqual(notFound);
      await expectDeleted();
    });

    it('deletes the warehouse even when a concurrent PATCH renames it first', async () => {
      const original = await seed(uuid, time);
      const name = 'Новый склад';
      const [patch, deletion] = await Promise.all([
        expectWarehouseHeaders(a.patch(path).send({ name })),
        expectWarehouseHeaders(a.delete(path)),
      ]);

      expect(deletion.status).toBe(204);
      expect(deletion.text).toBe('');
      if (patch.status === 200) {
        expectUpdatedWarehouse(patch, original, { name, map: original.map });
      } else {
        expect(patch.status).toBe(404);
        expect(patch.body).toStrictEqual(notFound);
      }
      await expectDeleted();
    });
  });

  describe('request validation', () => {
    const required = nameError('REQUIRED');
    const tooLong = nameError('NAME_TOO_LONG');
    const changedMap = { new: 2 };
    const invalidBodies: Array<[string, unknown, object]> = [
      ['an empty name', { name: '' }, required],
      ['an empty name with a map', { name: '', map: changedMap }, required],
      ['whitespace only', { name: ' \t\u00a0 ', map: changedMap }, required],
      ['101 code points', { name: '😀'.repeat(101), map: changedMap }, tooLong],
      [
        'NUL in the name',
        { name: 'Склад\u0000А', map: changedMap },
        invalidRequest,
      ],
      ['a numeric name', { name: 123, map: changedMap }, invalidRequest],
      ['a null name', { name: null, map: changedMap }, invalidRequest],
      ['an extra field', { name: 'Новый', extra: true }, invalidRequest],
      ['an array', [], invalidRequest],
      ['JSON null', null, invalidRequest],
    ];

    it('rejects malformed JSON on POST with a valid session without creating a warehouse', async () => {
      await expectError(
        sendMalformedJson(a.post('/warehouses')),
        400,
        invalidRequest,
      );
      await expectList(a, []);
    });

    it('rejects malformed JSON on PATCH with a valid session without changing the warehouse', async () => {
      const original = await seed(uuid, time);
      await expectError(
        sendMalformedJson(a.patch(`/warehouses/${uuid}`)),
        400,
        invalidRequest,
      );
      await expectGet(a, original);
    });

    it('accepts 100 Unicode code points after trimming', async () => {
      const created = await createWarehouse(a, ` \u00a0${'😀'.repeat(100)}\t`);
      await expectGet(a, created);
    });

    it.each([
      ...invalidBodies,
      ['no body', undefined, required],
      ['an empty object', {}, required],
      ['a map without a name', { map: changedMap }, required],
    ])(
      'POST rejects %s without creating a warehouse',
      async (_, body, error) => {
        await expectError(sendBody(a.post('/warehouses'), body), 400, error);
        await expectList(a, []);
      },
    );

    it.each([
      ...invalidBodies,
      ['no body', undefined, invalidRequest],
      ['an empty object', {}, invalidRequest],
    ])(
      'PATCH rejects %s without changing any field',
      async (_, body, error) => {
        const original = await seed(uuid, time);
        await expectError(
          sendBody(a.patch(`/warehouses/${uuid}`), body),
          400,
          error,
        );
        await expectGet(a, original);
      },
    );

    it('rejects a client-supplied owner on create and update', async () => {
      const body = { name: 'Новый', ownerUuid: owners[1], map: changedMap };
      await expectError(a.post('/warehouses').send(body), 400, invalidRequest);
      await expectList(a, []);
      await expectList(b, []);

      const original = await seed(uuid, time);
      await expectError(
        a.patch(`/warehouses/${uuid}`).send(body),
        400,
        invalidRequest,
      );
      await expectGet(a, original);
      await expectList(b, []);
    });
  });

  describe.each(['get', 'patch', 'delete'] as const)(
    '%s /warehouses/:uuid',
    (method) => {
      function requestAsA(id: string) {
        const path = `/warehouses/${id}`;
        if (method === 'patch') {
          return a.patch(path).send({ name: 'Новый', map: { new: 2 } });
        }
        return a[method](path);
      }

      it('rejects a malformed UUID before lookup', async () => {
        await expectError(requestAsA('abc'), 400, invalidRequest);
      });

      it('hides foreign and missing warehouses and preserves the owner’s data', async () => {
        const foreign = await createWarehouse(b, 'Склад Бориса', {
          private: true,
        });
        for (const id of [foreign.uuid, randomUUID()]) {
          await expectError(requestAsA(id), 404, notFound);
          await expectGet(b, foreign);
        }
        await expectList(a, []);
      });

      it('returns the same error after deletion', async () => {
        const own = await createWarehouse(a, 'Склад Анны');
        await expectResponse(a.delete(`/warehouses/${own.uuid}`), 204).expect(
          '',
        );
        await expectError(requestAsA(own.uuid), 404, notFound);
        await expectList(a, []);
      });
    },
  );
});
