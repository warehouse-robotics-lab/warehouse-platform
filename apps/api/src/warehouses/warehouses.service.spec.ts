import { HttpException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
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

    it('renames in one owner-scoped mutation without a prior read', async () => {
      const renamed = { ...ownRow, name: 'Новое имя' };
      persistence.updateManyAndReturn.mockResolvedValue([renamed]);

      expect(
        await capture(() => service.rename(ownScope, { name: 'Новое имя' })),
      ).toEqual({ ok: true, value: renamed });
      expect(persistence.updateManyAndReturn).toHaveBeenCalledTimes(1);
      expect(persistence.updateManyAndReturn).toHaveBeenCalledWith({
        where: { uuid: warehouseUuid, ownerUuid },
        data: { name: 'Новое имя' },
      });
      expect(persistence.findFirst).not.toHaveBeenCalled();
      expect(persistence.findMany).not.toHaveBeenCalled();
    });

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

  it('maps an empty rename result to 404 without another lookup', async () => {
    persistence.updateManyAndReturn.mockResolvedValue([]);

    await expectWarehouseNotFound(() => service.rename(scope, body));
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

  it.each(['rename', 'remove'] as const)(
    'maps P2025 from a concurrent deletion during %s to 404',
    async (operation) => {
      const error = prismaError('P2025');
      persistence.updateManyAndReturn.mockRejectedValue(error);
      persistence.deleteMany.mockRejectedValue(error);

      await expectWarehouseNotFound(() =>
        operation === 'rename'
          ? service.rename(scope, body)
          : service.remove(scope),
      );
      if (operation === 'rename') {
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

  it.each(['create', 'list', 'get', 'rename', 'remove'] as const)(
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
        rename: () => service.rename(scope, body),
        remove: () => service.remove(scope),
      };

      const result = await capture<unknown>(actions[operation]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe(error);
    },
  );

  it.each(['rename', 'remove'] as const)(
    'does not map another Prisma error to 404 during %s',
    async (operation) => {
      const error = prismaError('P2003');
      persistence.updateManyAndReturn.mockRejectedValue(error);
      persistence.deleteMany.mockRejectedValue(error);

      const result = await capture<unknown>(() =>
        operation === 'rename'
          ? service.rename(scope, body)
          : service.remove(scope),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe(error);
    },
  );
});
