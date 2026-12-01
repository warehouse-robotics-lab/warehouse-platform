export interface WarehouseBody {
  name: string;
}

// Test seams only. Validation will be implemented after the test review.
export function parseWarehouseBody(input: unknown): WarehouseBody {
  void input;
  throw new Error('parseWarehouseBody is not implemented');
}

export function parseWarehouseUuid(input: unknown): string {
  void input;
  throw new Error('parseWarehouseUuid is not implemented');
}
