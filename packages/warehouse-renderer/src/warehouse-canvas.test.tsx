import { act, createElement, Profiler } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CELL_SIZE_PX,
  DEFAULT_GRID_SIZE,
  LABEL_ACTIVE_COLOR,
} from "./consts.js";
import { WarehouseCanvas } from "./warehouse-canvas.js";

vi.mock("react-konva", () => import("./react-konva-mock.js"));

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

type Cell = {
  x: number;
  y: number;
};

type MapEntity = Cell & {
  id: string;
};

type WarehouseMap = {
  gridWidth: number;
  gridHeight: number;
  obstacles: Cell[];
  stations: MapEntity[];
  robots: MapEntity[];
};

type CanvasInput = {
  map?: WarehouseMap;
  selection?: Cell[];
  onSelect?: (cells: Cell[]) => void;
  gridWidth?: number;
  gridHeight?: number;
};

type KonvaProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  fill?: string;
  stroke?: string;
};

type Drawn = {
  kind: string;
  props: KonvaProps;
  element: HTMLElement;
};

const GRID = DEFAULT_GRID_SIZE;
const MARKER_KINDS = new Set([
  "Rect",
  "Circle",
  "Ellipse",
  "RegularPolygon",
  "Star",
  "Ring",
  "Arc",
  "Text",
  "Path",
  "Shape",
  "Wedge",
  "Image",
]);

const mounted: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(() => {
  for (const view of mounted) {
    act(() => {
      view.root.unmount();
    });
    view.container.remove();
  }
  mounted.length = 0;
});

function mapOf(
  input: Partial<WarehouseMap> & Pick<WarehouseMap, "robots">,
): WarehouseMap {
  return {
    gridWidth: GRID,
    gridHeight: GRID,
    obstacles: [],
    stations: [],
    ...input,
  };
}

const objectMap = mapOf({
  obstacles: [{ x: 2, y: 1 }],
  stations: [
    { id: "station-a", x: 4, y: 1 },
    { id: "station-b", x: 4, y: 3 },
  ],
  robots: [{ id: "robot-1", x: 0, y: 1 }],
});

function renderCanvas(input: CanvasInput = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });

  function rerender(next: CanvasInput) {
    act(() => {
      root.render(createElement(WarehouseCanvas, next));
    });
  }

  rerender(input);
  return { container, rerender };
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readProps(element: Element): KonvaProps {
  const text = element.getAttribute("data-props");
  if (text === null) {
    return {};
  }
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) {
    return {};
  }
  const props: KonvaProps = {};
  const x = optionalNumber(parsed.x);
  const y = optionalNumber(parsed.y);
  const width = optionalNumber(parsed.width);
  const height = optionalNumber(parsed.height);
  const radius = optionalNumber(parsed.radius);
  const fill = optionalString(parsed.fill);
  const stroke = optionalString(parsed.stroke);
  if (x !== undefined) {
    props.x = x;
  }
  if (y !== undefined) {
    props.y = y;
  }
  if (width !== undefined) {
    props.width = width;
  }
  if (height !== undefined) {
    props.height = height;
  }
  if (radius !== undefined) {
    props.radius = radius;
  }
  if (fill !== undefined) {
    props.fill = fill;
  }
  if (stroke !== undefined) {
    props.stroke = stroke;
  }
  return props;
}

function drawnNodes(container: HTMLElement): Drawn[] {
  return Array.from(container.querySelectorAll("[data-konva]")).flatMap(
    (node) => {
      if (!(node instanceof HTMLElement)) {
        return [];
      }
      const kind = node.getAttribute("data-konva");
      if (kind === null) {
        return [];
      }
      return [{ kind, props: readProps(node), element: node }];
    },
  );
}

function cellOf(props: KonvaProps): Cell | null {
  if (props.x === undefined || props.y === undefined) {
    return null;
  }
  const width =
    props.width ?? (props.radius === undefined ? undefined : props.radius * 2);
  const height =
    props.height ?? (props.radius === undefined ? undefined : props.radius * 2);
  if (width !== undefined && width > CELL_SIZE_PX) {
    return null;
  }
  if (height !== undefined && height > CELL_SIZE_PX) {
    return null;
  }
  const x = Math.floor(props.x / CELL_SIZE_PX);
  const y = Math.floor(props.y / CELL_SIZE_PX);
  if (x < 0 || y < 0 || x >= GRID || y >= GRID) {
    return null;
  }
  return { x, y };
}

function markers(container: HTMLElement): Array<Drawn & { cell: Cell }> {
  return drawnNodes(container).flatMap((node) => {
    if (!MARKER_KINDS.has(node.kind)) {
      return [];
    }
    const cell = cellOf(node.props);
    if (cell === null) {
      return [];
    }
    return [{ ...node, cell }];
  });
}

function markersAt(container: HTMLElement, cell: Cell) {
  return markers(container).filter(
    (marker) => marker.cell.x === cell.x && marker.cell.y === cell.y,
  );
}

function sign(node: Drawn): string {
  return JSON.stringify({
    kind: node.kind,
    fill: node.props.fill ?? null,
    stroke: node.props.stroke ?? null,
    radius: node.props.radius ?? null,
  });
}

function stageOf(container: HTMLElement): HTMLElement {
  const stage = container.querySelector("[data-konva='Stage']");
  if (!(stage instanceof HTMLElement)) {
    throw new Error("stage is missing");
  }
  return stage;
}

function stageSize(container: HTMLElement): { width: number; height: number } {
  const props = readProps(stageOf(container));
  if (props.width === undefined || props.height === undefined) {
    throw new Error("stage size is missing");
  }
  return { width: props.width, height: props.height };
}

function pointer(cell: Cell) {
  return {
    x: cell.x * CELL_SIZE_PX + CELL_SIZE_PX / 2,
    y: cell.y * CELL_SIZE_PX + CELL_SIZE_PX / 2,
  };
}

function dispatch(
  target: Element,
  type: "mousemove" | "mouseleave" | "click",
  point?: { x: number; y: number },
) {
  const event = new MouseEvent(type === "mouseleave" ? "mouseout" : type, {
    bubbles: true,
    cancelable: true,
    clientX: point?.x ?? 0,
    clientY: point?.y ?? 0,
  });
  act(() => {
    target.dispatchEvent(event);
  });
}

function axisLabel(
  container: HTMLElement,
  orientation: "horizontal" | "vertical",
  text: string,
): HTMLElement {
  const root = container.firstElementChild;
  if (!(root instanceof HTMLElement)) {
    throw new Error("canvas root is missing");
  }
  const strip = root.children.item(orientation === "horizontal" ? 1 : 2);
  if (!(strip instanceof HTMLElement)) {
    throw new Error("axis strip is missing");
  }
  const match = Array.from(strip.querySelectorAll("span")).find(
    (node) => node.textContent === text,
  );
  if (!(match instanceof HTMLElement)) {
    throw new Error(`axis label ${text} is missing`);
  }
  return match;
}

function axisTexts(
  container: HTMLElement,
  orientation: "horizontal" | "vertical",
): string[] {
  const root = container.firstElementChild;
  if (!(root instanceof HTMLElement)) {
    throw new Error("canvas root is missing");
  }
  const strip = root.children.item(orientation === "horizontal" ? 1 : 2);
  if (!(strip instanceof HTMLElement)) {
    throw new Error("axis strip is missing");
  }
  return Array.from(strip.querySelectorAll("span")).map(
    (node) => node.textContent ?? "",
  );
}

function numbersThrough(count: number): string[] {
  return Array.from({ length: count }, (_, index) => String(index + 1));
}

function isActiveLabel(element: HTMLElement): boolean {
  const color = element.style.color.replaceAll(" ", "").toLowerCase();
  return (
    color === LABEL_ACTIVE_COLOR.toLowerCase() || color === "rgb(37,99,235)"
  );
}

function markerSign(container: HTMLElement, cell: Cell): string {
  return sign(markersAt(container, cell)[0] ?? missingMarker());
}

function missingMarker(): Drawn {
  throw new Error("cell marker is missing");
}

describe("WarehouseCanvas", () => {
  it("does not commit another update when the pointer stays in one cell", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });
    const onRender = vi.fn();

    act(() => {
      root.render(
        createElement(
          Profiler,
          { id: "canvas", onRender },
          createElement(WarehouseCanvas),
        ),
      );
    });

    const stage = stageOf(container);
    dispatch(stage, "mousemove", { x: 65, y: 33 });
    const commits = onRender.mock.calls.length;
    dispatch(stage, "mousemove", { x: 70, y: 38 });

    expect(onRender).toHaveBeenCalledTimes(commits);
    dispatch(stage, "mousemove", { x: 97, y: 33 });
    expect(onRender).toHaveBeenCalledTimes(commits + 1);
  });

  it("draws axis numbers 1 through 20 and no cell objects without a map", () => {
    const { container } = renderCanvas();

    expect(axisTexts(container, "horizontal")).toEqual(numbersThrough(GRID));
    expect(axisTexts(container, "vertical")).toEqual(numbersThrough(GRID));
    expect(stageSize(container)).toEqual({
      width: GRID * CELL_SIZE_PX,
      height: GRID * CELL_SIZE_PX,
    });
    expect(markers(container)).toEqual([]);
  });

  it("keeps an explicit 10 by 8 grid when no map is passed", () => {
    const { container } = renderCanvas({ gridWidth: 10, gridHeight: 8 });

    expect(axisTexts(container, "horizontal")).toEqual(numbersThrough(10));
    expect(axisTexts(container, "vertical")).toEqual(numbersThrough(8));
    const width = 10 * CELL_SIZE_PX;
    const height = 8 * CELL_SIZE_PX;
    expect(stageSize(container)).toEqual({ width, height });

    const lines = Array.from(container.querySelectorAll("[data-konva='Line']"));
    const points = lines.map((line) => {
      const props: unknown = JSON.parse(
        line.getAttribute("data-props") ?? "{}",
      );
      return isRecord(props) ? props.points : undefined;
    });
    const columns = Array.from({ length: 11 }, (_, index) => {
      const x = index * CELL_SIZE_PX;
      return [x, 0, x, height];
    });
    const rows = Array.from({ length: 9 }, (_, index) => {
      const y = index * CELL_SIZE_PX;
      return [0, y, width, y];
    });

    expect(points).toHaveLength(columns.length + rows.length);
    expect(points).toEqual(expect.arrayContaining([...columns, ...rows]));
    expect(markers(container)).toEqual([]);
  });

  it("marks stations apart from obstacles and the robot", () => {
    const { container } = renderCanvas({ map: objectMap });
    const obstacleSign = markerSign(container, { x: 2, y: 1 });
    const stationSign = markerSign(container, { x: 4, y: 1 });
    const robotSign = markerSign(container, { x: 0, y: 1 });

    expect(markersAt(container, { x: 3, y: 1 })).toEqual([]);
    expect(markerSign(container, { x: 4, y: 3 })).toBe(stationSign);
    expect(new Set([obstacleSign, stationSign, robotSign]).size).toBe(3);
  });

  it("highlights the hovered cell and clears the highlight when the pointer leaves", () => {
    const { container } = renderCanvas();
    const stage = stageOf(container);

    dispatch(stage, "mousemove", pointer({ x: 2, y: 1 }));

    expect(markersAt(container, { x: 2, y: 1 }).length).toBeGreaterThan(0);
    expect(isActiveLabel(axisLabel(container, "horizontal", "3"))).toBe(true);
    expect(isActiveLabel(axisLabel(container, "vertical", "2"))).toBe(true);

    dispatch(stage, "mouseleave");

    expect(markers(container)).toEqual([]);
    expect(isActiveLabel(axisLabel(container, "horizontal", "3"))).toBe(false);
    expect(isActiveLabel(axisLabel(container, "vertical", "2"))).toBe(false);
  });

  it("reports one clicked cell and draws the selection frame only from selection", () => {
    const onSelect = vi.fn<(cells: Cell[]) => void>();
    const { container, rerender } = renderCanvas({ onSelect, selection: [] });
    const cell = { x: 5, y: 5 };
    const stage = stageOf(container);

    dispatch(stage, "click", pointer(cell));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith([cell]);
    expect(markers(container)).toEqual([]);

    rerender({ onSelect, selection: [cell] });

    expect(markersAt(container, cell).length).toBeGreaterThan(0);
  });

  it("draws the selection frame above the hover frame after a click", () => {
    const cell = { x: 5, y: 5 };
    const onSelect = vi.fn<(cells: Cell[]) => void>();
    const { container, rerender } = renderCanvas({ onSelect, selection: [] });
    const stage = stageOf(container);

    dispatch(stage, "mousemove", pointer(cell));
    const hoverSign = markerSign(container, cell);
    dispatch(stage, "click", pointer(cell));
    expect(onSelect).toHaveBeenCalledWith([cell]);

    rerender({ onSelect, selection: [cell] });
    const frames = markersAt(container, cell).map(sign);
    expect(frames).toHaveLength(2);
    expect(frames[0]).toBe(hoverSign);
    expect(frames[1]).not.toBe(hoverSign);

    dispatch(stage, "mouseleave");
    expect(markersAt(container, cell).map(sign)).toEqual([frames[1]]);
  });

  it("reports the robot cell and does not include the robot id", () => {
    const onSelect = vi.fn<(cells: Cell[]) => void>();
    const { container } = renderCanvas({
      onSelect,
      map: mapOf({ robots: [{ id: "robot-1", x: 0, y: 1 }] }),
    });

    dispatch(stageOf(container), "click", pointer({ x: 0, y: 1 }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith([{ x: 0, y: 1 }]);
  });

  it("ignores a click on an axis label and keeps the selection frame", () => {
    const onSelect = vi.fn<(cells: Cell[]) => void>();
    const cell = { x: 1, y: 1 };
    const { container } = renderCanvas({ onSelect, selection: [cell] });

    expect(markersAt(container, cell).length).toBeGreaterThan(0);

    dispatch(axisLabel(container, "horizontal", "1"), "click");

    expect(onSelect).not.toHaveBeenCalled();
    expect(markersAt(container, cell).length).toBeGreaterThan(0);
    expect(
      markers(container).every(
        (marker) => marker.cell.x === cell.x && marker.cell.y === cell.y,
      ),
    ).toBe(true);
  });

  it("ignores a click outside the grid and keeps the selection frame", () => {
    const onSelect = vi.fn<(cells: Cell[]) => void>();
    const cell = { x: 1, y: 1 };
    const { container } = renderCanvas({ onSelect, selection: [cell] });

    expect(markersAt(container, cell).length).toBeGreaterThan(0);

    dispatch(stageOf(container), "click", {
      x: GRID * CELL_SIZE_PX + 4,
      y: CELL_SIZE_PX / 2,
    });

    expect(onSelect).not.toHaveBeenCalled();
    expect(markersAt(container, cell).length).toBeGreaterThan(0);
    expect(
      markers(container).every(
        (marker) => marker.cell.x === cell.x && marker.cell.y === cell.y,
      ),
    ).toBe(true);
  });

  it("draws a selection frame for the given cell and removes it when selection is empty", () => {
    const cell = { x: 5, y: 5 };
    const { container, rerender } = renderCanvas({ selection: [cell] });

    expect(markersAt(container, cell).length).toBeGreaterThan(0);

    rerender({ selection: [] });

    expect(markers(container)).toEqual([]);
  });

  it("moves the robot mark to the new cell on the next render", () => {
    const { container, rerender } = renderCanvas({ map: objectMap });
    const robotSign = markerSign(container, { x: 0, y: 1 });
    const obstacleSign = markerSign(container, { x: 2, y: 1 });
    const stationSign = markerSign(container, { x: 4, y: 1 });

    rerender({
      map: {
        ...objectMap,
        robots: [{ id: "robot-1", x: 5, y: 5 }],
      },
    });

    const robotMarks = markers(container).filter(
      (marker) => sign(marker) === robotSign,
    );
    expect(robotMarks.map((marker) => marker.cell)).toEqual([{ x: 5, y: 5 }]);
    expect(markersAt(container, { x: 5, y: 5 })).toHaveLength(1);
    expect(markersAt(container, { x: 0, y: 1 })).toEqual([]);
    expect(markerSign(container, { x: 2, y: 1 })).toBe(obstacleSign);
    expect(markersAt(container, { x: 3, y: 1 })).toEqual([]);
    expect(markerSign(container, { x: 4, y: 1 })).toBe(stationSign);
    expect(markerSign(container, { x: 4, y: 3 })).toBe(stationSign);
  });
});
