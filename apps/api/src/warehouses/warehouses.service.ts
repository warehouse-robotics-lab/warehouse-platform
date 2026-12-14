import { NotFoundException } from '@nestjs/common';
import { Prisma, type Warehouse } from '../generated/prisma/client';
import type { WarehouseBody, WarehousePatchBody } from './warehouse-validation';

export type WarehouseRecord = Warehouse;

export interface WarehouseOwnerScope {
  uuid: string;
  ownerUuid: string;
}

type MapWrite = {
  map?: Prisma.InputJsonValue | typeof Prisma.JsonNull;
};

// The generated Prisma delegate or a unit-test double supplies this contract.
export interface WarehousePersistence {
  create(args: {
    data: Omit<WarehouseBody, 'map'> & MapWrite & { ownerUuid: string };
  }): Promise<WarehouseRecord>;
  findMany(args: {
    where: { ownerUuid: string };
    orderBy: Array<{ createdAt?: 'desc'; uuid?: 'desc' }>;
  }): Promise<WarehouseRecord[]>;
  findFirst(args: {
    where: WarehouseOwnerScope;
  }): Promise<WarehouseRecord | null>;
  updateManyAndReturn(args: {
    where: WarehouseOwnerScope;
    data: Omit<WarehousePatchBody, 'map'> & MapWrite;
  }): Promise<WarehouseRecord[]>;
  deleteMany(args: { where: WarehouseOwnerScope }): Promise<{ count: number }>;
}

function mapForWrite(body: WarehouseBody | WarehousePatchBody): MapWrite {
  return Object.hasOwn(body, 'map')
    ? { map: body.map === null ? Prisma.JsonNull : body.map }
    : {};
}

function warehouseNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'WAREHOUSE_NOT_FOUND',
    message: 'Склад не найден',
  });
}

function rethrowMutationError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  ) {
    throw warehouseNotFound();
  }
  throw error;
}

// Registered with Nest only when the protected HTTP module is connected.
export class WarehousesService {
  constructor(readonly persistence: WarehousePersistence) {}

  create(ownerUuid: string, body: WarehouseBody): Promise<WarehouseRecord> {
    return this.persistence.create({
      data: { name: body.name, ownerUuid, ...mapForWrite(body) },
    });
  }

  list(ownerUuid: string): Promise<WarehouseRecord[]> {
    return this.persistence.findMany({
      where: { ownerUuid },
      orderBy: [{ createdAt: 'desc' }, { uuid: 'desc' }],
    });
  }

  async get(scope: WarehouseOwnerScope): Promise<WarehouseRecord> {
    const warehouse = await this.persistence.findFirst({ where: scope });
    if (!warehouse) throw warehouseNotFound();
    return warehouse;
  }

  async update(
    scope: WarehouseOwnerScope,
    body: WarehousePatchBody,
  ): Promise<WarehouseRecord> {
    const data = {
      ...mapForWrite(body),
      ...(Object.hasOwn(body, 'name') ? { name: body.name } : {}),
    };
    try {
      const [warehouse] = await this.persistence.updateManyAndReturn({
        where: scope,
        data,
      });
      if (!warehouse) throw warehouseNotFound();
      return warehouse;
    } catch (error: unknown) {
      rethrowMutationError(error);
    }
  }

  async remove(scope: WarehouseOwnerScope): Promise<void> {
    try {
      const { count } = await this.persistence.deleteMany({ where: scope });
      if (count === 0) throw warehouseNotFound();
    } catch (error: unknown) {
      rethrowMutationError(error);
    }
  }
}
