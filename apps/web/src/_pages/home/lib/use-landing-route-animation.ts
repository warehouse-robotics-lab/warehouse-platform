"use client";

import { useEffect, useState } from "react";
import {
  getRouteState,
  getScrollProgress,
  isRouteAnimationEnabled,
} from "./landing-route-animation";

export function useLandingRouteAnimation() {
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frameId: number | null = null;

    function updateProgress() {
      frameId = null;

      if (!isRouteAnimationEnabled(window.innerWidth, reducedMotion.matches)) {
        setProgress(null);
        return;
      }

      setProgress(
        getScrollProgress(
          window.scrollY,
          document.documentElement.scrollHeight,
          window.innerHeight,
        ),
      );
    }

    function scheduleUpdate() {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateProgress);
      }
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    reducedMotion.addEventListener("change", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      reducedMotion.removeEventListener("change", scheduleUpdate);

      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, []);

  return progress === null ? null : getRouteState(progress);
}
