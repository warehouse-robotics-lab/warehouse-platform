import { memo } from "react";
import { Circle, Rect } from "react-konva";
import {
  CELL_SIZE_PX,
  GRID_LINE_WIDTH,
  OBSTACLE_COLOR,
  ROBOT_COLOR,
  STATION_COLOR,
} from "../consts.js";
import type { Cell, WarehouseMap } from "../types.js";

export const CellFrame = ({ cell, color }: { cell: Cell; color: string }) => {
  return (
    <Rect
      x={cell.x * CELL_SIZE_PX + 0.5}
      y={cell.y * CELL_SIZE_PX + 0.5}
      width={CELL_SIZE_PX - 1}
      height={CELL_SIZE_PX - 1}
      stroke={color}
      strokeWidth={GRID_LINE_WIDTH}
      listening={false}
    />
  );
};

const MapObjectsComponent = ({
  map,
  showRobots = true,
}: {
  map: WarehouseMap;
  showRobots?: boolean;
}) => {
  return (
    <>
      {map.obstacles.map((cell) => (
        <Rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x * CELL_SIZE_PX + 4}
          y={cell.y * CELL_SIZE_PX + 4}
          width={CELL_SIZE_PX - 8}
          height={CELL_SIZE_PX - 8}
          fill={OBSTACLE_COLOR}
          listening={false}
        />
      ))}
      {map.stations.map((station) => (
        <Rect
          key={station.id}
          x={station.x * CELL_SIZE_PX + 6}
          y={station.y * CELL_SIZE_PX + 6}
          width={CELL_SIZE_PX - 12}
          height={CELL_SIZE_PX - 12}
          fill={STATION_COLOR}
          listening={false}
        />
      ))}
      {showRobots &&
        map.robots.map((robot) => (
          <Circle
            key={robot.id}
            x={robot.x * CELL_SIZE_PX + CELL_SIZE_PX / 2}
            y={robot.y * CELL_SIZE_PX + CELL_SIZE_PX / 2}
            radius={CELL_SIZE_PX / 3}
            fill={ROBOT_COLOR}
            listening={false}
          />
        ))}
    </>
  );
};

export const MapObjects = memo(MapObjectsComponent);
