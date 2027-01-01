"use client";

import { Bot } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  getRobotPosition,
  measureRouteGeometry,
} from "../lib/landing-route-geometry";
import { useLandingRouteAnimation } from "../lib/use-landing-route-animation";

const robotStatusLabels = {
  idle: "свободен",
  working: "выполняет задание",
  carrying: "везёт груз",
};

export function LandingRoute({ children }: { children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const route = useLandingRouteAnimation();
  const animationEnabled = route !== null;
  const [geometry, setGeometry] = useState<ReturnType<
    typeof measureRouteGeometry
  > | null>(null);

  useEffect(() => {
    const main = mainRef.current;

    if (!main || !animationEnabled) {
      return;
    }

    const updateGeometry = () => {
      setGeometry(measureRouteGeometry(main));
    };

    const observer = new ResizeObserver(updateGeometry);

    main.querySelectorAll("[data-route-segment]").forEach((section) => {
      observer.observe(section);
    });

    window.addEventListener("resize", updateGeometry);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateGeometry);
    };
  }, [animationEnabled]);

  const robotPosition =
    route && geometry ? getRobotPosition(geometry, route) : null;

  return (
    <main
      ref={mainRef}
      data-landing-page
      data-route-mode={animationEnabled && geometry ? "animated" : "static"}
      className="relative w-full flex-1"
    >
      {children}
      {robotPosition && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        >
          <polyline
            points={robotPosition.passedPoints
              .map(({ x, y }) => `${x},${y}`)
              .join(" ")}
            fill="none"
            stroke="#93C5FD"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {route &&
        geometry &&
        robotPosition &&
        route.cargoLocation !== "robot" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-30 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-[5px] border-2 border-white bg-[#F59E0B]"
            style={{
              left:
                route.routeSegment === "receiving"
                  ? geometry.receivingCargo.x +
                    (robotPosition.x + 12 - geometry.receivingCargo.x) *
                      route.transferProgress
                  : robotPosition.x +
                    12 +
                    (geometry.shippingCargo.x - robotPosition.x - 12) *
                      route.transferProgress,
              top:
                route.routeSegment === "receiving"
                  ? geometry.receivingCargo.y +
                    (robotPosition.y - 9 - geometry.receivingCargo.y) *
                      route.transferProgress
                  : robotPosition.y -
                    9 +
                    (geometry.shippingCargo.y - robotPosition.y + 9) *
                      route.transferProgress,
            }}
          />
        )}
      {route && robotPosition && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-20 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl border-2 border-white bg-primary text-primary-foreground shadow-sm"
          style={{ left: robotPosition.x, top: robotPosition.y }}
        >
          <Bot size={22} />
          {route.cargoLocation === "robot" && (
            <span className="absolute top-0 -right-[3px] size-[18px] rounded-[5px] border-2 border-white bg-[#F59E0B]" />
          )}
          <span
            className={`absolute inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-xs whitespace-nowrap ${
              route.routeSegment === "shipping"
                ? "top-1/2 right-full mr-1 -translate-y-1/2"
                : "top-full left-1/2 mt-1 -translate-x-1/2"
            }`}
          >
            <span className="font-semibold text-foreground">R-01</span>
            <span className="text-muted-foreground">
              {robotStatusLabels[route.robotStatus]}
            </span>
          </span>
        </span>
      )}
    </main>
  );
}
