import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { z } from 'zod';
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

const mapCases: Array<[string, WarehouseMap]> = [
  ...warehouseMapCases,
  [
    'own __proto__ keys at the root and inside an array',
    { ['__proto__']: { preview: true }, layers: [{ ['__proto__']: 'floor' }] },
  ],
];

function expectResponse(test: request.Test, status: number) {
  return test.expect(status).expect('Cache-Control', 'no-store');
}

const invalidRequest = {
  code: 'INVALID_REQUEST',
  message: 'Некорректный запрос',
};
const notFound = {
  code: 'WAREHOUSE_NOT_FOUND',
  message: 'Склад не найден',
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
}

// Supertest treats send(null) as an absent body. Send literal JSON null on the wire.
function sendBody(test: request.Test, body: unknown) {
  return body === undefined
    ? test
    : test.type('json').send(JSON.stringify(body));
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

// Enable with the supported A/B session fixture from #40 (task 2.1).
// A 404 from /auth/register is not a red test of the warehouse routes.
describe.skip('Warehouses (e2e, waiting for #40 sessions)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let a: request.Agent;
  let b: request.Agent;
  const owners: string[] = [];

  async function register(name: string, origin: string) {
    const client = request.agent(app.getHttpServer());
    client.set('Origin', origin);
    const response = await client
      .post('/auth/register')
      .send({
        name,
        email: `warehouse-${randomUUID()}@example.com`,
        password: 'Ab1!defg',
      })
      .expect(201)
      .expect('Set-Cookie', /HttpOnly/i);
    const { user } = response.body as { user: { uuid: string } };
    owners.push(z.uuid().parse(user.uuid));
    return client;
  }

  beforeAll(async () => {
    if (
      !process.env.TEST_DATABASE_URL ||
      process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL
    ) {
      throw new Error('Warehouse e2e requires the isolated test database.');
    }
    const origin = process.env.TRUSTED_ORIGINS?.split(',')[0].trim();
    if (!origin) throw new Error('Warehouse e2e requires a trusted Origin.');
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    a = await register('Анна', origin);
    b = await register('Борис', origin);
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

  const uuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed5';
  const time = '2026-01-02T00:00:00.000Z';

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

  async function expectPatch(
    changes: { name?: string; map?: WarehouseMap },
    expected: { name: string; map: WarehouseMap },
  ) {
    const original = await seed(uuid, time);
    const response = await expectResponse(
      a.patch(`/warehouses/${uuid}`).send(changes),
      200,
    );
    const { warehouse } = response.body as { warehouse: PublicWarehouse };
    const updatedAt = timestamp.parse(warehouse.updatedAt);
    expect(Date.parse(updatedAt)).toBeGreaterThan(
      Date.parse(original.updatedAt),
    );
    const updated = { ...original, ...expected, updatedAt };
    expect(response.body).toStrictEqual({ warehouse: updated });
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
