import type { WarehouseMap } from "@warehouse/warehouse-renderer";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Warehouse = {
  uuid: string;
  name: string;
  map: Json;
  createdAt: string;
  updatedAt: string;
};

const demoMap = {
  mapId: "demo",
  mapVersion: 1,
  gridWidth: 20,
  gridHeight: 20,
  obstacles: [{ x: 2, y: 1 }],
  stations: [
    { id: "pickup", x: 4, y: 1 },
    { id: "delivery", x: 4, y: 3 },
  ],
  robots: [{ id: "robot-1", x: 0, y: 1 }],
} satisfies WarehouseMap & { mapId: string; mapVersion: number };

export function createLocalWarehouseApi() {
  const demoUuid = "8a19ec85-320c-43e5-b821-c04f793c6e66";
  const now = new Date().toISOString();
  const records = new Map<string, Warehouse>([
    [
      demoUuid,
      {
        uuid: demoUuid,
        name: "Склад № 1",
        map: structuredClone(demoMap),
        createdAt: now,
        updatedAt: now,
      },
    ],
  ]);
  const invalid = { status: 400, code: "INVALID_REQUEST" } as const;
  const missing = { status: 404, code: "WAREHOUSE_NOT_FOUND" } as const;
  return {
    demoUuid,
    async get(uuid: string) {
      const record = records.get(uuid);
      return record
        ? { status: 200 as const, warehouse: structuredClone(record) }
        : missing;
    },
    async post({ name, map = {} }: { name: string; map?: Json }) {
      if (!name?.trim()) return invalid;
      const timestamp = new Date().toISOString();
      const warehouse = {
        uuid: crypto.randomUUID(),
        name,
        map,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      records.set(warehouse.uuid, structuredClone(warehouse));
      return { status: 201 as const, warehouse };
    },
    async patch(uuid: string, { name, map }: { name?: string; map?: Json }) {
      const previous = records.get(uuid);
      if (!previous) return missing;
      if (
        (map === undefined && name === undefined) ||
        (name !== undefined && !name.trim())
      )
        return invalid;
      const warehouse = {
        ...previous,
        name: name ?? previous.name,
        map: map === undefined ? previous.map : map,
        updatedAt: new Date().toISOString(),
      };
      records.set(uuid, structuredClone(warehouse));
      return { status: 200 as const, warehouse: structuredClone(warehouse) };
    },
  };
}
