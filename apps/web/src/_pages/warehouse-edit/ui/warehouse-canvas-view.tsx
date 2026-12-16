"use client";

import dynamic from "next/dynamic";

const AXIS_SIZE_PX = 28;
const GRID_SIZE_PX = 640;

export const WarehouseCanvasView = dynamic(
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
