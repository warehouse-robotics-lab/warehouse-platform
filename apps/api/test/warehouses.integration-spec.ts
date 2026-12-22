import { INestApplication, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { Prisma } from '../src/generated/prisma/client';
import { getDatabaseSchema } from '../src/prisma/database-url';
import { PrismaService } from '../src/prisma/prisma.service';
import type { WarehouseMap } from '../src/warehouses/warehouse-validation';
import { WarehousesService } from '../src/warehouses/warehouses.service';
import { warehouseMapCases } from './fixtures/warehouse-map';

describe('Warehouse persistence integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let config: ConfigService;
  let schema: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    config = app.get(ConfigService);
    const databaseUrl = config.getOrThrow<string>('DATABASE_URL');
    const configuredSchema = getDatabaseSchema(databaseUrl);
    if (!configuredSchema || configuredSchema.toLowerCase() === 'public') {
      throw new Error(
        'Warehouse integration tests require a non-public schema.',
      );
    }
    schema = configuredSchema;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  async function expectWarehouseTable(): Promise<void> {
    const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = ${schema}
        AND table_name = 'Warehouse'
        AND table_type = 'BASE TABLE'
    `;

    expect(tables).toEqual([{ table_name: 'Warehouse' }]);
  }

  it('has the Warehouse table in the configured test schema', async () => {
    await expectWarehouseTable();
  });

  describe('model contract after the Warehouse migration', () => {
    let warehouses: PrismaService['warehouse'];
    let ownerA: string;
    let ownerB: string;
    let createdOwners: string[];

    beforeEach(async () => {
      createdOwners = [];
      await expectWarehouseTable();
      expect('warehouse' in prisma).toBe(true);
      warehouses = prisma.warehouse;

      for (const name of ['Owner A', 'Owner B']) {
        const owner = await prisma.user.create({
          data: {
            email: `warehouse-${randomUUID()}@example.com`,
            password: 'test-password-hash',
            name,
          },
        });
        createdOwners.push(owner.uuid);
      }
      [ownerA, ownerB] = createdOwners;
    });

    afterEach(async () => {
      if (createdOwners.length > 0) {
        await warehouses.deleteMany({
          where: { ownerUuid: { in: createdOwners } },
        });
        await prisma.user.deleteMany({
          where: { uuid: { in: createdOwners } },
        });
      }
    });

    it('generates a canonical UUID and server timestamps on create', async () => {
      const before = Date.now();
      const row = await warehouses.create({
        data: { name: 'Основной склад', ownerUuid: ownerA },
      });
      const after = Date.now();

      expect(row.uuid).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      expect(row.ownerUuid).toBe(ownerA);
      expect(row.map).toEqual({});
      for (const timestamp of [row.createdAt, row.updatedAt]) {
        expect(timestamp).toBeInstanceOf(Date);
        // PostgreSQL and the Node process may have slightly different clocks.
        expect(timestamp.getTime()).toBeGreaterThanOrEqual(before - 5000);
        expect(timestamp.getTime()).toBeLessThanOrEqual(after + 5000);
      }
      // No invariant requires createdAt and updatedAt to be equal.
    });

    it('updates updatedAt while preserving createdAt on rename', async () => {
      const oldTime = new Date('2026-01-01T00:00:00.000Z');
      const row = await warehouses.create({
        data: {
          name: 'До переименования',
          ownerUuid: ownerA,
          createdAt: oldTime,
          updatedAt: oldTime,
          map: { layers: ['unchanged'] },
        },
      });

      const renamed = await warehouses.update({
        where: { uuid: row.uuid },
        data: { name: 'После переименования' },
      });

      expect(renamed.name).toBe('После переименования');
      expect(renamed.map).toEqual({ layers: ['unchanged'] });
      expect(renamed.createdAt).toEqual(oldTime);
      expect(renamed.updatedAt.getTime()).toBeGreaterThan(oldTime.getTime());
    });

    it('round-trips an already normalized name and preserves its internal tab', async () => {
      const row = await warehouses.create({
        data: { name: 'Основной\tсклад', ownerUuid: ownerA },
      });

      const stored = await warehouses.findUnique({ where: { uuid: row.uuid } });
      expect(stored?.name).toBe('Основной\tсклад');
    });

    function insertNameDirectly(uuid: string, name: string): Promise<number> {
      // Identifiers cannot be query parameters; quote the configured schema.
      // All row values stay parameterized and bypass Prisma model validation.
      const table = Prisma.raw(`"${schema.replaceAll('"', '""')}"."Warehouse"`);
      return prisma.$executeRaw`
        INSERT INTO ${table} (uuid, name, "ownerUuid", "createdAt", "updatedAt")
        VALUES (${uuid}, ${name}, ${ownerA}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `;
    }

    it('stores map in a non-nullable PostgreSQL json column', async () => {
      const columns = await prisma.$queryRaw<
        Array<{ data_type: string; is_nullable: string }>
      >`
        SELECT data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = ${schema}
          AND table_name = 'Warehouse'
          AND column_name = 'map'
      `;
      expect(columns).toEqual([{ data_type: 'json', is_nullable: 'NO' }]);
    });

    it('defaults map to an empty object for a direct SQL insert', async () => {
      const uuid = randomUUID();
      await insertNameDirectly(uuid, 'Склад без карты');

      const stored = await warehouses.findUnique({ where: { uuid } });
      expect(stored?.map).toEqual({});
    });

    it.each(warehouseMapCases)(
      'persists map as %s without changing its value',
      async (_case, map) => {
        const row = await warehouses.create({
          data: {
            name: 'Склад',
            ownerUuid: ownerA,
            map: map === null ? Prisma.JsonNull : map,
          },
        });
        const stored = await warehouses.findUnique({
          where: { uuid: row.uuid },
        });
        expect(row.map).toEqual(map);
        expect(stored?.map).toEqual(map);

        const table = Prisma.raw(
          `"${schema.replaceAll('"', '""')}"."Warehouse"`,
        );
        const values = await prisma.$queryRaw<Array<{ sql_null: boolean }>>`
        SELECT map IS NULL AS sql_null FROM ${table} WHERE uuid = ${row.uuid}
      `;
        expect(values).toEqual([{ sql_null: false }]);
      },
    );

    it.each(warehouseMapCases)(
      'replaces only map with %s and updates timestamps',
      async (_case, map) => {
        const oldTime = new Date('2026-01-01T00:00:00.000Z');
        const row = await warehouses.create({
          data: {
            name: 'Прежнее имя',
            ownerUuid: ownerA,
            map: { old: 'must disappear' },
            createdAt: oldTime,
            updatedAt: oldTime,
          },
        });
        const updated = await warehouses.update({
          where: { uuid: row.uuid },
          data: { map: map === null ? Prisma.JsonNull : map },
        });

        expect(updated.map).toEqual(map);
        expect(updated.name).toBe('Прежнее имя');
        expect(updated.createdAt).toEqual(oldTime);
        expect(updated.updatedAt.getTime()).toBeGreaterThan(oldTime.getTime());
        expect(
          await warehouses.findUnique({ where: { uuid: row.uuid } }),
        ).toEqual(updated);
      },
    );

    it('accepts 100 emoji code points in a direct SQL insert', async () => {
      const uuid = randomUUID();
      const name = '😀'.repeat(100);

      await expect(insertNameDirectly(uuid, name)).resolves.toBe(1);
      const stored = await warehouses.findUnique({ where: { uuid } });
      expect(stored?.name).toBe(name);
    });

    it.each([
      ['an empty name', ''],
      ['101 emoji code points', '😀'.repeat(101)],
    ])('rejects %s with a database CHECK constraint', async (_case, name) => {
      const uuid = randomUUID();

      await expect(insertNameDirectly(uuid, name)).rejects.toThrow(
        /check constraint/i,
      );
      await expect(
        warehouses.findUnique({ where: { uuid } }),
      ).resolves.toBeNull();
    });

    it('has a valid composite B-tree index for the warehouse list', async () => {
      const indexes = await prisma.$queryRaw<
        Array<{ columns: string[]; descending: boolean[] }>
      >`
        SELECT
          ARRAY(
            SELECT a.attname::text
            FROM unnest(i.indkey::smallint[]) WITH ORDINALITY AS k(attnum, position)
            JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
            ORDER BY k.position
          ) AS columns,
          ARRAY(
            SELECT (o.value & 1) = 1
            FROM unnest(i.indoption::smallint[]) WITH ORDINALITY AS o(value, position)
            ORDER BY o.position
          ) AS descending
        FROM pg_index i
        JOIN pg_class t ON t.oid = i.indrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        JOIN pg_class ix ON ix.oid = i.indexrelid
        JOIN pg_am am ON am.oid = ix.relam
        WHERE n.nspname = ${schema}
          AND t.relname = 'Warehouse'
          AND am.amname = 'btree'
          AND i.indisvalid AND i.indisready AND NOT i.indisunique
          AND i.indpred IS NULL AND i.indexprs IS NULL
      `;

      expect(indexes).toContainEqual({
        columns: ['ownerUuid', 'createdAt', 'uuid'],
        descending: [false, true, true],
      });
    });

    it('allows two warehouses with the same name for one owner', async () => {
      const first = await warehouses.create({
        data: { name: 'Основной склад', ownerUuid: ownerA },
      });
      const second = await warehouses.create({
        data: { name: 'Основной склад', ownerUuid: ownerA },
      });

      expect(second.uuid).not.toBe(first.uuid);
      expect(
        await warehouses.findUnique({ where: { uuid: first.uuid } }),
      ).toEqual(first);
      expect(
        await warehouses.findUnique({ where: { uuid: second.uuid } }),
      ).toEqual(second);
    });

    it('preserves the warehouse after reconnecting with a new Prisma client', async () => {
      const row = await warehouses.create({
        data: {
          name: 'Сохранённый склад',
          ownerUuid: ownerA,
          map: { layers: [1, null, 'preview'] },
        },
      });
      await prisma.$disconnect();
      const reconnected = new PrismaService(config);

      try {
        await reconnected.$connect();
        expect(
          await reconnected.warehouse.findUnique({
            where: { uuid: row.uuid },
          }),
        ).toEqual(row);
      } finally {
        await reconnected.$disconnect();
        await prisma.$connect();
      }
    });

    it('returns only rows matching the explicit owner filter', async () => {
      const own = await warehouses.create({
        data: { name: 'Склад A', ownerUuid: ownerA },
      });
      const foreign = await warehouses.create({
        data: { name: 'Склад B', ownerUuid: ownerB },
      });

      const orderBy = [{ createdAt: 'desc' }, { uuid: 'desc' }] as const;
      expect(
        await warehouses.findMany({
          where: { ownerUuid: ownerA },
          orderBy: [...orderBy],
        }),
      ).toEqual([own]);
      expect(
        await warehouses.findMany({
          where: { ownerUuid: ownerB },
          orderBy: [...orderBy],
        }),
      ).toEqual([foreign]);
    });

    it('rejects a warehouse whose owner does not exist', async () => {
      await expect(
        warehouses.create({
          data: { name: 'Без владельца', ownerUuid: randomUUID() },
        }),
      ).rejects.toMatchObject({ code: 'P2003' });
    });

    it('restricts deletion of an owner and preserves the warehouse', async () => {
      const row = await warehouses.create({
        data: { name: 'Склад владельца', ownerUuid: ownerA },
      });

      await expect(
        prisma.user.delete({ where: { uuid: ownerA } }),
      ).rejects.toMatchObject({ code: 'P2003' });
      expect(
        await prisma.user.findUnique({ where: { uuid: ownerA } }),
      ).not.toBeNull();
      expect(
        await warehouses.findUnique({ where: { uuid: row.uuid } }),
      ).toEqual(row);

      const rules = await prisma.$queryRaw<Array<{ delete_rule: string }>>`
        SELECT rc.delete_rule
        FROM information_schema.referential_constraints rc
        JOIN information_schema.key_column_usage kcu
          ON kcu.constraint_catalog = rc.constraint_catalog
         AND kcu.constraint_schema = rc.constraint_schema
         AND kcu.constraint_name = rc.constraint_name
        WHERE kcu.table_schema = ${schema}
          AND kcu.table_name = 'Warehouse'
          AND kcu.column_name = 'ownerUuid'
      `;
      expect(rules).toEqual([{ delete_rule: 'RESTRICT' }]);
    });

    describe('owner-scoped service with the generated Prisma delegate', () => {
      let service: WarehousesService;

      beforeEach(() => {
        service = new WarehousesService(prisma.warehouse);
      });

      it('preserves an own __proto__ key after create and a fresh read', async () => {
        // A literal __proto__ without brackets would set the JS prototype.
        const map = { ['__proto__']: { preview: true }, layers: [] };
        const row = await service.create(ownerA, { name: 'Карта склада', map });
        const stored = await service.get({ uuid: row.uuid, ownerUuid: ownerA });

        expect(Object.keys(stored.map ?? {})).toContain('__proto__');
        expect(stored.map).toStrictEqual(map);
        expect(row.map).toStrictEqual(map);
      });

      it.each<[string, WarehouseMap]>([
        ['root', { ['__proto__']: { preview: false } }],
        ['nested', { layers: [{ ['__proto__']: 'floor' }] }],
      ])(
        'preserves a %s __proto__ key after update and a fresh read',
        async (_level, map) => {
          const row = await service.create(ownerA, {
            name: 'Карта склада',
            map: { old: true },
          });
          const scope = { uuid: row.uuid, ownerUuid: ownerA };
          const updated = await service.update(scope, { map });
          const stored = await service.get(scope);

          expect(stored.map).toStrictEqual(map);
          expect(updated.map).toStrictEqual(map);
        },
      );

      it('persists map-only updates and returns ordered lists for each owner', async () => {
        const oldTime = new Date('2026-01-01T00:00:00.000Z');
        const older = await warehouses.create({
          data: {
            name: 'Старый склад',
            ownerUuid: ownerA,
            map: { old: true },
            createdAt: oldTime,
            updatedAt: oldTime,
          },
        });
        const own = await service.create(ownerA, {
          name: 'Новый склад',
          map: null,
        });
        const foreign = await service.create(ownerB, { name: 'Чужой склад' });
        expect(own.map).toBeNull();
        expect(foreign.map).toEqual({});
        expect(await service.list(ownerA)).toEqual([own, older]);
        expect(await service.list(ownerB)).toEqual([foreign]);

        const scope = { uuid: older.uuid, ownerUuid: ownerA };
        const updated = await service.update(scope, { map: null });
        expect(updated.name).toBe(older.name);
        expect(updated.map).toBeNull();
        expect(updated.createdAt).toEqual(oldTime);
        expect(updated.updatedAt.getTime()).toBeGreaterThan(oldTime.getTime());
        expect(await service.get(scope)).toEqual(updated);
      });

      it('lists warehouses for one owner by createdAt descending, then uuid descending', async () => {
        const earlier = new Date('2026-01-01T00:00:00.000Z');
        const later = new Date('2026-01-02T00:00:00.000Z');
        const olderUuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed7';
        const lowerUuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed5';
        const higherUuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed6';

        for (const [uuid, createdAt] of [
          [lowerUuid, later],
          [olderUuid, earlier],
          [higherUuid, later],
        ] as const) {
          await warehouses.create({
            data: { uuid, name: 'Склад', ownerUuid: ownerA, createdAt },
          });
        }
        await warehouses.create({
          data: { name: 'Чужой склад', ownerUuid: ownerB, createdAt: later },
        });

        const rows = await service.list(ownerA);
        expect(rows.map(({ uuid }) => uuid)).toEqual([
          higherUuid,
          lowerUuid,
          olderUuid,
        ]);
      });

      it.each(['get', 'update', 'remove'] as const)(
        'rejects foreign and missing warehouses during %s without changing owner data',
        async (operation) => {
          const foreign = await warehouses.create({
            data: { name: 'Склад B', ownerUuid: ownerB, map: { owner: 'B' } },
          });
          for (const uuid of [foreign.uuid, randomUUID()]) {
            const scope = { uuid, ownerUuid: ownerA };
            const action =
              operation === 'update'
                ? service.update(scope, {
                    name: 'Попытка изменения',
                    map: null,
                  })
                : service[operation](scope);
            await expect(action).rejects.toBeInstanceOf(NotFoundException);
            expect(
              await warehouses.findUnique({ where: { uuid: foreign.uuid } }),
            ).toEqual(foreign);
          }
        },
      );

      it('allows exactly one of two concurrent owner-scoped deletions', async () => {
        const row = await service.create(ownerA, { name: 'Удаляемый склад' });
        const scope = { uuid: row.uuid, ownerUuid: ownerA };
        const results = await Promise.allSettled([
          service.remove(scope),
          service.remove(scope),
        ]);

        const completed = results.filter(
          (result) => result.status === 'fulfilled',
        );
        const failed = results.filter((result) => result.status === 'rejected');
        expect(completed).toHaveLength(1);
        expect(failed).toHaveLength(1);
        expect(completed[0].value).toBeUndefined();
        const reason: unknown = failed[0].reason;
        expect(reason).toBeInstanceOf(NotFoundException);
        expect(
          await warehouses.findUnique({ where: { uuid: row.uuid } }),
        ).toBeNull();
        expect(await service.list(ownerA)).toEqual([]);
      });

      it('deletes the warehouse even when a rename runs concurrently', async () => {
        const row = await service.create(ownerA, {
          name: 'Исходный склад',
          map: { layers: ['floor'] },
        });
        const scope = { uuid: row.uuid, ownerUuid: ownerA };
        const name = 'Новый склад';

        const [rename, deletion] = await Promise.allSettled([
          service.update(scope, { name }),
          service.remove(scope),
        ]);

        expect(deletion).toStrictEqual({
          status: 'fulfilled',
          value: undefined,
        });
        if (rename.status === 'fulfilled') {
          expect(rename.value).toMatchObject({
            ...scope,
            name,
            map: row.map,
            createdAt: row.createdAt,
          });
        } else {
          const error: unknown = rename.reason;
          if (!(error instanceof NotFoundException)) throw error;
          expect(error.getStatus()).toBe(404);
          expect(error.getResponse()).toStrictEqual({
            code: 'WAREHOUSE_NOT_FOUND',
            message: 'Склад не найден',
          });
        }

        await expect(
          warehouses.findUnique({ where: { uuid: row.uuid } }),
        ).resolves.toBeNull();
        await expect(service.get(scope)).rejects.toBeInstanceOf(
          NotFoundException,
        );
        await expect(service.list(ownerA)).resolves.toEqual([]);
      });
    });
  });
});
