import type { WarehouseMap } from "@warehouse/warehouse-renderer";

export const demoMap = {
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
