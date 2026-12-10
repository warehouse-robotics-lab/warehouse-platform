import { HttpException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { warehouseMapCases } from '../../test/fixtures/warehouse-map';
import {
  WarehousesService,
  type WarehousePersistence,
  type WarehouseRecord,
} from './warehouses.service';

const ownerA = '6b15eafe-419f-41f0-98e9-c72dc76d4421';
const ownerB = 'b06f985e-22a3-4f47-aa65-171f3126c848';
const warehouseUuid = '7d7cc15c-4260-4dcb-94c5-58aa5b364ed6';
const scope = { uuid: warehouseUuid, ownerUuid: ownerA };
const body = { name: 'Основной склад' };
const first: WarehouseRecord = {
  uuid: warehouseUuid,
  name: 'Основной склад',
  map: {},
  ownerUuid: ownerA,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

async function capture<T>(
  action: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> {
  try {
    return { ok: true, value: await action() };
  } catch (error: unknown) {
    return { ok: false, error };
  }
}

async function expectWarehouseNotFound(
  action: () => Promise<unknown>,
): Promise<void> {
  const result = await capture(action);
  expect(result.ok).toBe(false);
  if (result.ok) return;

  expect(result.error).toBeInstanceOf(HttpException);
  if (!(result.error instanceof HttpException)) return;

  expect(result.error.getStatus()).toBe(404);
  expect(result.error.getResponse()).toEqual({
    code: 'WAREHOUSE_NOT_FOUND',
    message: 'Склад не найден',
  });
}

function prismaError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Test persistence failure', {
    code,
    clientVersion: '7.10.1',
  });
}

describe('WarehousesService owner scope', () => {
  let persistence: {
    [K in keyof WarehousePersistence]: jest.Mock<
      ReturnType<WarehousePersistence[K]>,
      Parameters<WarehousePersistence[K]>
    >;
  };
  let service: WarehousesService;

  beforeEach(() => {
    persistence = {
      create: jest.fn<
        ReturnType<WarehousePersistence['create']>,
        Parameters<WarehousePersistence['create']>
      >(),
      findMany: jest.fn<
        ReturnType<WarehousePersistence['findMany']>,
        Parameters<WarehousePersistence['findMany']>
      >(),
      findFirst: jest.fn<
        ReturnType<WarehousePersistence['findFirst']>,
        Parameters<WarehousePersistence['findFirst']>
      >(),
      updateManyAndReturn: jest.fn<
        ReturnType<WarehousePersistence['updateManyAndReturn']>,
        Parameters<WarehousePersistence['updateManyAndReturn']>
      >(),
      deleteMany: jest.fn<
        ReturnType<WarehousePersistence['deleteMany']>,
        Parameters<WarehousePersistence['deleteMany']>
      >(),
    };
    service = new WarehousesService(persistence);
  });

  describe.each([
    ['A', ownerA],
    ['B', ownerB],
  ])('operations for owner %s', (_label, ownerUuid) => {
    const ownScope = { uuid: warehouseUuid, ownerUuid };
    const ownRow: WarehouseRecord = { ...first, ownerUuid };

    it('creates a warehouse for the supplied current owner', async () => {
      persistence.create.mockResolvedValue(ownRow);

      expect(await capture(() => service.create(ownerUuid, body))).toEqual({
        ok: true,
        value: ownRow,
      });
      expect(persistence.create).toHaveBeenCalledTimes(1);
      expect(persistence.create).toHaveBeenCalledWith({
        data: { name: 'Основной склад', ownerUuid },
      });
    });

    it('lists only that owner with the stable ordering', async () => {
      persistence.findMany.mockResolvedValue([ownRow]);

      expect(await capture(() => service.list(ownerUuid))).toEqual({
        ok: true,
        value: [ownRow],
      });
      expect(persistence.findMany).toHaveBeenCalledTimes(1);
      expect(persistence.findMany).toHaveBeenCalledWith({
        where: { ownerUuid },
        orderBy: [{ createdAt: 'desc' }, { uuid: 'desc' }],
      });
    });

    it('looks up a warehouse using both uuid and ownerUuid', async () => {
      persistence.findFirst.mockResolvedValue(ownRow);

      expect(await capture(() => service.get(ownScope))).toEqual({
        ok: true,
        value: ownRow,
      });
      expect(persistence.findFirst).toHaveBeenCalledTimes(1);
      expect(persistence.findFirst).toHaveBeenCalledWith({
        where: { uuid: warehouseUuid, ownerUuid },
      });
    });

    it('updates in one owner-scoped mutation without a prior read', async () => {
      const updated = { ...ownRow, name: 'Новое имя' };
      persistence.updateManyAndReturn.mockResolvedValue([updated]);

      expect(
        await capture(() => service.update(ownScope, { name: 'Новое имя' })),
      ).toEqual({ ok: true, value: updated });
      expect(persistence.updateManyAndReturn).toHaveBeenCalledTimes(1);
      expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
        where: { uuid: warehouseUuid, ownerUuid },
        data: { name: 'Новое имя' },
      });
      expect(persistence.findFirst).not.toHaveBeenCalled();
      expect(persistence.findMany).not.toHaveBeenCalled();
    });

    it.each(warehouseMapCases)(
      'replaces map with %s in one owner-scoped mutation',
      async (_case, map) => {
        const updated = { ...ownRow, map };
        persistence.updateManyAndReturn.mockResolvedValue([updated]);

        expect(await capture(() => service.update(ownScope, { map }))).toEqual({
          ok: true,
          value: updated,
        });
        expect(persistence.updateManyAndReturn).toHaveBeenCalledTimes(1);
        expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
          where: ownScope,
          data: { map: map === null ? Prisma.JsonNull : map },
        });
        expect(persistence.findFirst).not.toHaveBeenCalled();
        expect(persistence.findMany).not.toHaveBeenCalled();
      },
    );

    it('deletes in one owner-scoped mutation without a prior read', async () => {
      persistence.deleteMany.mockResolvedValue({ count: 1 });

      expect(await capture(() => service.remove(ownScope))).toEqual({
        ok: true,
        value: undefined,
      });
      expect(persistence.deleteMany).toHaveBeenCalledTimes(1);
      expect(persistence.deleteMany).toHaveBeenCalledWith({
        where: { uuid: warehouseUuid, ownerUuid },
      });
      expect(persistence.findFirst).not.toHaveBeenCalled();
      expect(persistence.findMany).not.toHaveBeenCalled();
    });
  });

  it('returns an empty list for an owner without warehouses', async () => {
    persistence.findMany.mockResolvedValue([]);

    expect(await capture(() => service.list(ownerA))).toEqual({
      ok: true,
      value: [],
    });
  });

  it.each(warehouseMapCases)(
    'creates a warehouse with map as %s',
    async (_case, map) => {
      const row = { ...first, map };
      persistence.create.mockResolvedValue(row);

      expect(
        await capture(() => service.create(ownerA, { ...body, map })),
      ).toEqual({
        ok: true,
        value: row,
      });
      expect(persistence.create).toHaveBeenCalledWith({
        data: {
          ...body,
          ownerUuid: ownerA,
          map: map === null ? Prisma.JsonNull : map,
        },
      });
    },
  );

  it('updates name and map together in one scoped mutation', async () => {
    const patch = { name: 'Новое имя', map: { layers: [] } };
    const row = { ...first, ...patch };
    persistence.updateManyAndReturn.mockResolvedValue([row]);

    expect(await capture(() => service.update(scope, patch))).toEqual({
      ok: true,
      value: row,
    });
    expect(persistence.updateManyAndReturn).toHaveBeenCalledTimes(1);
    expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
      where: scope,
      data: patch,
    });
    expect(persistence.findFirst).not.toHaveBeenCalled();
  });

  it('does not send map to persistence when only name is supplied', async () => {
    const row = { ...first, name: 'Новое имя', map: ['unchanged', null] };
    persistence.updateManyAndReturn.mockResolvedValue([row]);

    expect(
      await capture(() => service.update(scope, { name: row.name })),
    ).toEqual({
      ok: true,
      value: row,
    });
    expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
      where: scope,
      data: { name: row.name },
    });
  });

  it('returns 404 for a map-only update outside the owner scope', async () => {
    persistence.updateManyAndReturn.mockResolvedValue([]);

    await expectWarehouseNotFound(() => service.update(scope, { map: null }));
    expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
      where: scope,
      data: { map: Prisma.JsonNull },
    });
    expect(persistence.findFirst).not.toHaveBeenCalled();
  });

  it('allows the same name on two creates without a uniqueness precheck', async () => {
    const second = {
      ...first,
      uuid: 'f714dfe6-7625-4beb-9d7e-b8f04d6d3615',
    };
    persistence.create
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    expect(await capture(() => service.create(ownerA, body))).toEqual({
      ok: true,
      value: first,
    });
    expect(await capture(() => service.create(ownerA, body))).toEqual({
      ok: true,
      value: second,
    });
    expect(persistence.create).toHaveBeenCalledTimes(2);
    expect(persistence.findFirst).not.toHaveBeenCalled();
    expect(persistence.findMany).not.toHaveBeenCalled();
  });

  it('returns the same 404 when an owner-scoped lookup finds no record', async () => {
    persistence.findFirst.mockResolvedValue(null);

    await expectWarehouseNotFound(() => service.get(scope));
    expect(persistence.findFirst).toHaveBeenCalledWith({ where: scope });
  });

  it('maps an empty update result to 404 without another lookup', async () => {
    persistence.updateManyAndReturn.mockResolvedValue([]);

    await expectWarehouseNotFound(() => service.update(scope, body));
    expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
      where: scope,
      data: body,
    });
    expect(persistence.findFirst).not.toHaveBeenCalled();
  });

  it('maps zero deleted rows to 404 without another lookup', async () => {
    persistence.deleteMany.mockResolvedValue({ count: 0 });

    await expectWarehouseNotFound(() => service.remove(scope));
    expect(persistence.deleteMany).toHaveBeenCalledWith({ where: scope });
    expect(persistence.findFirst).not.toHaveBeenCalled();
  });

  it.each(['update', 'remove'] as const)(
    'maps P2025 from a concurrent deletion during %s to 404',
    async (operation) => {
      const error = prismaError('P2025');
      persistence.updateManyAndReturn.mockRejectedValue(error);
      persistence.deleteMany.mockRejectedValue(error);

      await expectWarehouseNotFound(() =>
        operation === 'update'
          ? service.update(scope, body)
          : service.remove(scope),
      );
      if (operation === 'update') {
        expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
          where: scope,
          data: body,
        });
        expect(persistence.deleteMany).not.toHaveBeenCalled();
      } else {
        expect(persistence.deleteMany).toHaveBeenCalledWith({ where: scope });
        expect(persistence.updateManyAndReturn).not.toHaveBeenCalled();
      }
      expect(persistence.findFirst).not.toHaveBeenCalled();
    },
  );

  it.each(['create', 'list', 'get', 'update', 'remove'] as const)(
    'does not disguise an unavailable database as not found during %s',
    async (operation) => {
      const error = new Error('Database connection lost');
      persistence.create.mockRejectedValue(error);
      persistence.findMany.mockRejectedValue(error);
      persistence.findFirst.mockRejectedValue(error);
      persistence.updateManyAndReturn.mockRejectedValue(error);
      persistence.deleteMany.mockRejectedValue(error);
      const actions = {
        create: () => service.create(ownerA, body),
        list: () => service.list(ownerA),
        get: () => service.get(scope),
        update: () => service.update(scope, body),
        remove: () => service.remove(scope),
      };

      const result = await capture<unknown>(actions[operation]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe(error);
    },
  );

  it.each(['update', 'remove'] as const)(
    'does not map another Prisma error to 404 during %s',
    async (operation) => {
      const error = prismaError('P2003');
      persistence.updateManyAndReturn.mockRejectedValue(error);
      persistence.deleteMany.mockRejectedValue(error);

      const result = await capture<unknown>(() =>
        operation === 'update'
          ? service.update(scope, body)
          : service.remove(scope),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe(error);
    },
  );
});
