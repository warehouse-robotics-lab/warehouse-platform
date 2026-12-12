import type { KonvaEventObject } from "konva/lib/Node";
import { useCallback, useRef, useState } from "react";
import { CELL_SIZE_PX } from "./consts.js";
import type { Cell, HoveredCell } from "./types.js";

export function useCanvasPointer(
  gridWidth: number,
  gridHeight: number,
  onSelect: ((cells: Cell[]) => void) | undefined,
) {
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const hoveredRef = useRef<HoveredCell | null>(null);

  const cellAt = useCallback(
    (event: KonvaEventObject<MouseEvent>): Cell | null => {
      const position = event.target.getStage()?.getPointerPosition();
      if (!position) return null;
      const x = Math.floor(position.x / CELL_SIZE_PX);
      const y = Math.floor(position.y / CELL_SIZE_PX);
      if (x < 0 || y < 0 || x >= gridWidth || y >= gridHeight) return null;
      return { x, y };
    },
    [gridWidth, gridHeight],
  );

  const clearHover = useCallback(() => {
    hoveredRef.current = null;
    setHovered(null);
  }, []);

  const handleStageMouseMove = useCallback(
    (event: KonvaEventObject<MouseEvent>) => {
      const cell = cellAt(event);
      const current = hoveredRef.current;
      if (!cell && !current) return;
      if (cell && current?.column === cell.x && current.row === cell.y) return;
      const next = cell ? { column: cell.x, row: cell.y } : null;
      hoveredRef.current = next;
      setHovered(next);
    },
    [cellAt],
  );

  const handleClick = useCallback(
    (event: KonvaEventObject<MouseEvent>) => {
      const cell = cellAt(event);
      if (cell) onSelect?.([cell]);
    },
    [cellAt, onSelect],
  );

  return { hovered, clearHover, handleStageMouseMove, handleClick };
}
