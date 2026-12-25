export function getScrollProgress(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number,
): number {
  const maxScroll = scrollHeight - innerHeight;

  if (maxScroll <= 0) {
    return 0;
  }

  if (scrollY > 0 && maxScroll - scrollY < 1) {
    return 1;
  }

  return Math.min(1, Math.max(0, scrollY / maxScroll));
}

export function isRouteAnimationEnabled(
  width: number,
  prefersReducedMotion: boolean,
): boolean {
  return width >= 1024 && !prefersReducedMotion;
}

type RouteState = {
  robotStatus: "idle" | "working" | "carrying";
  cargoLocation: "receiving" | "transferring" | "robot" | "shipping";
  routeSegment: "receiving" | "how" | "features" | "shipping";
  segmentProgress: number;
  transferProgress: number;
  completedRouteProgress: number;
};

export function getRouteState(progress: number): RouteState {
  if (progress <= 0) {
    return {
      robotStatus: "idle",
      cargoLocation: "receiving",
      routeSegment: "receiving",
      segmentProgress: 0,
      transferProgress: 0,
      completedRouteProgress: 0,
    };
  }

  if (progress >= 1) {
    return {
      robotStatus: "idle",
      cargoLocation: "shipping",
      routeSegment: "shipping",
      segmentProgress: 1,
      transferProgress: 1,
      completedRouteProgress: 1,
    };
  }

  if (progress >= 0.2 && progress < 0.9) {
    const isHowSection = progress < 0.5;

    return {
      robotStatus: "carrying",
      cargoLocation: "robot",
      routeSegment: isHowSection ? "how" : "features",
      segmentProgress: isHowSection
        ? (progress * 100 - 20) / 30
        : (progress * 100 - 50) / 40,
      transferProgress: 1,
      completedRouteProgress: progress,
    };
  }

  if (progress < 0.2) {
    const transferProgress = Math.min(
      1,
      Math.max(0, (progress * 100 - 0.5) / 1.5),
    );

    return {
      robotStatus: transferProgress === 1 ? "carrying" : "working",
      cargoLocation:
        transferProgress === 1
          ? "robot"
          : transferProgress === 0
            ? "receiving"
            : "transferring",
      routeSegment: "receiving",
      segmentProgress: progress / 0.2,
      transferProgress,
      completedRouteProgress: progress,
    };
  }

  const transferProgress = Math.max(0, progress * 100 - 99);

  return {
    robotStatus: transferProgress === 0 ? "carrying" : "working",
    cargoLocation: transferProgress === 0 ? "robot" : "transferring",
    routeSegment: "shipping",
    segmentProgress: (progress * 100 - 90) / 10,
    transferProgress,
    completedRouteProgress: progress,
  };
}
