import type { WarehouseBody } from './warehouse-validation';

export interface WarehouseRecord {
  uuid: string;
  name: string;
  ownerUuid: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WarehouseOwnerScope {
  uuid: string;
  ownerUuid: string;
}

// The future Prisma delegate or a unit-test double supplies this contract.
export interface WarehousePersistence {
  create(args: {
    data: WarehouseBody & { ownerUuid: string };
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
    data: WarehouseBody;
  }): Promise<WarehouseRecord[]>;
  deleteMany(args: { where: WarehouseOwnerScope }): Promise<{ count: number }>;
}

// Not registered in AppModule. Methods deliberately contain no CRUD logic.
export class WarehousesService {
  constructor(readonly persistence: WarehousePersistence) {}

  create(ownerUuid: string, body: WarehouseBody): Promise<WarehouseRecord> {
    void ownerUuid;
    void body;
    return Promise.reject(
      new Error('WarehousesService.create is not implemented'),
    );
  }

  list(ownerUuid: string): Promise<WarehouseRecord[]> {
    void ownerUuid;
    return Promise.reject(
      new Error('WarehousesService.list is not implemented'),
    );
  }

  get(scope: WarehouseOwnerScope): Promise<WarehouseRecord> {
    void scope;
    return Promise.reject(
      new Error('WarehousesService.get is not implemented'),
    );
  }

  rename(
    scope: WarehouseOwnerScope,
    body: WarehouseBody,
  ): Promise<WarehouseRecord> {
    void scope;
    void body;
    return Promise.reject(
      new Error('WarehousesService.rename is not implemented'),
    );
  }

  remove(scope: WarehouseOwnerScope): Promise<void> {
    void scope;
    return Promise.reject(
      new Error('WarehousesService.remove is not implemented'),
    );
  }
}
