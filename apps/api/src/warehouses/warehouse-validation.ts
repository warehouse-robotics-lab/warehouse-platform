export type WarehouseMap =
  | null
  | boolean
  | number
  | string
  | WarehouseMap[]
  | { [key: string]: WarehouseMap };

export interface WarehouseBody {
  name: string;
  map?: WarehouseMap;
}

export interface WarehousePatchBody {
  name?: string;
  map?: WarehouseMap;
}

// Test seams only. Validation will be implemented after the test review.
export function parseWarehouseBody(input: unknown): WarehouseBody {
  void input;
  throw new Error('parseWarehouseBody is not implemented');
}

export function parseWarehousePatchBody(input: unknown): WarehousePatchBody {
  void input;
  throw new Error('parseWarehousePatchBody is not implemented');
}

export function parseWarehouseUuid(input: unknown): string {
  void input;
  throw new Error('parseWarehouseUuid is not implemented');
}
