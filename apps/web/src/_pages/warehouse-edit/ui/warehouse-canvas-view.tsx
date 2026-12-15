"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Cell, WarehouseMap } from "@warehouse/warehouse-renderer";

const AXIS_SIZE_PX = 28;
const GRID_SIZE_PX = 640;

const WarehouseCanvas = dynamic(
  () =>
    import("@warehouse/warehouse-renderer").then(
      (module) => module.WarehouseCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden
        className="bg-muted"
        style={{
          width: AXIS_SIZE_PX + GRID_SIZE_PX,
          height: AXIS_SIZE_PX + GRID_SIZE_PX,
        }}
      />
    ),
  },
);

const demoMap: WarehouseMap = {
  gridWidth: 20,
  gridHeight: 20,
  obstacles: [{ x: 2, y: 1 }],
  stations: [
    { id: "pickup", x: 4, y: 1 },
    { id: "delivery", x: 4, y: 3 },
  ],
  robots: [{ id: "robot-1", x: 0, y: 1 }],
};

export const WarehouseCanvasView = () => {
  const [selection, setSelection] = useState<Cell[]>([]);

  return (
    <div className="max-w-full min-w-0 overflow-x-auto">
      <div className="mb-4 flex items-center gap-4">
        <span>
          {selection.length
            ? `Выбрана клетка: ${selection[0]?.x}, ${selection[0]?.y}`
            : "Клетка не выбрана"}
        </span>
      </div>
      <WarehouseCanvas
        map={demoMap}
        selection={selection}
        onSelect={setSelection}
      />
    </div>
  );
};
