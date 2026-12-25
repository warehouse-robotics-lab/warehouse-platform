import type { AnimationSlice } from "./projection.js";
export type Cell = { x: number; y: number };

export type MapEntity = Cell & { id: string };

export type WarehouseMap = {
  gridWidth: number;
  gridHeight: number;
  obstacles: Cell[];
  stations: MapEntity[];
  robots: MapEntity[];
};

export type WarehouseCanvasProps =
  | {
      mode: "simulation";
      map: WarehouseMap;
      runId: string;
      robots: AnimationSlice[];
      onMotionEnd?: (() => void) | undefined;
      selection?: never;
      onSelect?: never;
      gridWidth?: never;
      gridHeight?: never;
    }
  | {
      mode?: "edit";
      map?: WarehouseMap;
      selection?: Cell[];
      onSelect?: (cells: Cell[]) => void;
      gridWidth?: number;
      gridHeight?: number;
    };

export type HoveredCell = {
  column: number;
  row: number;
};

export type AxisLabelProps = {
  active: boolean;
  label: number;
};

export type AxisStripProps = {
  count: number;
  activeIndex: number | undefined;
  orientation: "horizontal" | "vertical";
};
