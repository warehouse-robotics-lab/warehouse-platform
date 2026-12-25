import { MovingRobot } from "./components/moving-robot.js";
import { Layer, Line, Rect, Stage } from "react-konva";
import { AxisStrip } from "./components/axis-strip.js";
import {
  AXIS_SIZE_PX,
  CELL_SIZE_PX,
  DEFAULT_GRID_SIZE,
  GRID_BACKGROUND_COLOR,
  GRID_LINE_COLOR,
  GRID_LINE_WIDTH,
  LABEL_ACTIVE_COLOR,
  SELECTION_COLOR,
} from "./consts.js";
import type { WarehouseCanvasProps } from "./types.js";
import { useCanvasPointer } from "./use-canvas-pointer.js";
import { MapObjects, CellFrame } from "./components/map-objects.js";

export type { WarehouseCanvasProps } from "./types.js";

// Keep the full stroke inside the stage on all four edges.
function edgeOffset(index: number, count: number) {
  if (index === 0) return GRID_LINE_WIDTH / 2;
  if (index === count) return -GRID_LINE_WIDTH / 2;
  return 0;
}

export const WarehouseCanvas = (props: WarehouseCanvasProps) => {
  const {
    map,
    selection = [],
    onSelect,
    gridWidth: widthProp = DEFAULT_GRID_SIZE,
    gridHeight: heightProp = DEFAULT_GRID_SIZE,
  } = props;
  const simulation = props.mode === "simulation";
  const robot = simulation ? props.robots[0] : undefined;
  const gridWidth = map?.gridWidth ?? widthProp;
  const gridHeight = map?.gridHeight ?? heightProp;
  const width = gridWidth * CELL_SIZE_PX;
  const height = gridHeight * CELL_SIZE_PX;
  const { hovered, clearHover, handleStageMouseMove, handleClick } =
    useCanvasPointer(gridWidth, gridHeight, simulation ? undefined : onSelect);
  return (
    <div
      onMouseLeave={clearHover}
      style={{
        display: "grid",
        gridTemplateColumns: `${AXIS_SIZE_PX}px ${width}px`,
        gridTemplateRows: `${AXIS_SIZE_PX}px ${height}px`,
        width: AXIS_SIZE_PX + width,
      }}
    >
      <div />
      <AxisStrip
        count={gridWidth}
        activeIndex={hovered?.column}
        orientation="horizontal"
      />
      <AxisStrip
        count={gridHeight}
        activeIndex={hovered?.row}
        orientation="vertical"
      />
      <Stage
        width={width}
        height={height}
        onMouseLeave={clearHover}
        onMouseMove={handleStageMouseMove}
        onClick={handleClick}
      >
        <Layer>
          <Rect width={width} height={height} fill={GRID_BACKGROUND_COLOR} />
          {Array.from({ length: gridWidth + 1 }, (_, index) => (
            <Line
              key={`column-${index}`}
              x={edgeOffset(index, gridWidth)}
              points={[index * CELL_SIZE_PX, 0, index * CELL_SIZE_PX, height]}
              stroke={GRID_LINE_COLOR}
              strokeWidth={GRID_LINE_WIDTH}
            />
          ))}
          {Array.from({ length: gridHeight + 1 }, (_, index) => (
            <Line
              key={`row-${index}`}
              y={edgeOffset(index, gridHeight)}
              points={[0, index * CELL_SIZE_PX, width, index * CELL_SIZE_PX]}
              stroke={GRID_LINE_COLOR}
              strokeWidth={GRID_LINE_WIDTH}
            />
          ))}
          {map && <MapObjects map={map} showRobots={!simulation} />}
          {simulation && robot && (
            <MovingRobot
              key={JSON.stringify([props.runId, robot.id])}
              command={robot}
              onMotionEnd={props.onMotionEnd}
            />
          )}
          {hovered && (
            <CellFrame
              cell={{ x: hovered.column, y: hovered.row }}
              color={LABEL_ACTIVE_COLOR}
            />
          )}
          {!simulation &&
            selection.map((cell) => (
              <CellFrame
                key={`${cell.x}-${cell.y}`}
                cell={cell}
                color={SELECTION_COLOR}
              />
            ))}
        </Layer>
      </Stage>
    </div>
  );
};
