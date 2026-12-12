// Records react-konva props as DOM nodes. Warehouse rules stay in WarehouseCanvas.
import { createElement, type MouseEvent, type ReactNode } from "react";

type MockProps = Record<string, unknown> & {
  children?: ReactNode;
};

function serialize(props: MockProps): string {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (key === "children" || typeof value === "function") {
      continue;
    }
    data[key] = value;
  }
  return JSON.stringify(data);
}

function konvaPointer(event: MouseEvent<HTMLDivElement>) {
  const point = { x: event.clientX, y: event.clientY };
  return {
    target: {
      getStage() {
        return {
          getPointerPosition() {
            return point;
          },
        };
      },
    },
  };
}

function callHandler(value: unknown, event: unknown) {
  if (typeof value === "function") {
    (value as (next: unknown) => void)(event);
  }
}

function Stage({ children, ...props }: MockProps) {
  function mouseHandler(name: string) {
    return (event: MouseEvent<HTMLDivElement>) => {
      callHandler(props[name], konvaPointer(event));
    };
  }

  return createElement(
    "div",
    {
      "data-konva": "Stage",
      "data-props": serialize(props),
      onMouseDown: mouseHandler("onMouseDown"),
      onMouseMove: mouseHandler("onMouseMove"),
      onMouseUp: mouseHandler("onMouseUp"),
      onClick: mouseHandler("onClick"),
      onMouseLeave: () => {
        callHandler(props.onMouseLeave, undefined);
      },
    },
    children,
  );
}

function createShape(kind: string) {
  return function MockShape({ children, ...props }: MockProps) {
    return createElement(
      "div",
      {
        "data-konva": kind,
        "data-props": serialize(props),
      },
      children,
    );
  };
}

export { Stage };

export const Layer = createShape("Layer");
export const Group = createShape("Group");
export const Rect = createShape("Rect");
export const Line = createShape("Line");
export const Circle = createShape("Circle");
export const Ellipse = createShape("Ellipse");
export const Text = createShape("Text");
export const Arrow = createShape("Arrow");
export const Path = createShape("Path");
export const Shape = createShape("Shape");
export const RegularPolygon = createShape("RegularPolygon");
export const Star = createShape("Star");
export const Ring = createShape("Ring");
export const Arc = createShape("Arc");
export const Label = createShape("Label");
export const Tag = createShape("Tag");
export const Image = createShape("Image");
export const Wedge = createShape("Wedge");
