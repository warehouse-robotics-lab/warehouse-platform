import type { getRouteState } from "./landing-route-animation";

type Point = {
  x: number;
  y: number;
};

type SectionSize = {
  top: number;
  width: number;
  height: number;
};

function toPagePoint(
  section: SectionSize,
  designHeight: number,
  x: number,
  y: number,
): Point {
  return {
    x: (x / 1440) * section.width,
    y: section.top + (y / designHeight) * section.height,
  };
}

export function getRouteGeometry(
  receiving: SectionSize,
  how: SectionSize,
  features: SectionSize,
  shipping: SectionSize,
) {
  return {
    receivingCargo: toPagePoint(receiving, 960, 1288, 136),
    receiving: [
      toPagePoint(receiving, 960, 1272, 180),
      toPagePoint(receiving, 960, 1272, 168),
      toPagePoint(receiving, 960, 1272, 408),
      toPagePoint(receiving, 960, 984, 408),
      toPagePoint(receiving, 960, 984, 840),
      toPagePoint(receiving, 960, 120, 840),
      toPagePoint(receiving, 960, 120, 960),
    ],
    how: [toPagePoint(how, 1, 120, 0), toPagePoint(how, 1, 120, 1)],
    features: [
      toPagePoint(features, 1056, 120, 0),
      toPagePoint(features, 1056, 120, 96),
      toPagePoint(features, 1056, 1320, 96),
      toPagePoint(features, 1056, 1320, 1056),
    ],
    shippingCargo: toPagePoint(shipping, 624, 1096, 387),
    shipping: [
      toPagePoint(shipping, 624, 1320, 0),
      toPagePoint(shipping, 624, 1320, 216),
      toPagePoint(shipping, 624, 1080, 216),
      toPagePoint(shipping, 624, 1080, 336),
      toPagePoint(shipping, 624, 1080, 360),
    ],
  };
}

function getPathLengths(points: Point[]) {
  const lengths = points.slice(1).map((end, index) => {
    const start = points[index];
    return Math.hypot(end.x - start.x, end.y - start.y);
  });

  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  return { lengths, totalLength };
}

function getPassedPoints(points: Point[], progress: number): Point[] {
  const { lengths, totalLength } = getPathLengths(points);
  let remaining = totalLength * progress;
  const passed = [points[0]];

  for (let index = 0; index < lengths.length; index++) {
    if (remaining <= lengths[index]) {
      break;
    }

    passed.push(points[index + 1]);
    remaining -= lengths[index];
  }

  return [...passed, getPointOnPath(points, progress)];
}

export function getPointOnPath(points: Point[], progress: number): Point {
  const { lengths, totalLength } = getPathLengths(points);
  let remaining = totalLength * progress;

  for (let index = 0; index < lengths.length; index++) {
    const length = lengths[index];
    const start = points[index];
    const end = points[index + 1];

    if (remaining <= length && length > 0) {
      const fraction = remaining / length;

      return {
        x: start.x + (end.x - start.x) * fraction,
        y: start.y + (end.y - start.y) * fraction,
      };
    }

    remaining -= length;
  }

  return points[points.length - 1];
}

function getMotionSegments(
  geometry: ReturnType<typeof getRouteGeometry>,
  turnProgress: number,
) {
  const { receiving, how, features, shipping } = geometry;
  const howMiddle = getPointOnPath(how, 0.5);
  const featuresMiddle = getPointOnPath(features.slice(1, 3), 0.5);

  const earlyTurn = turnProgress < 0.7;

  const segments = [
    { end: 0.02, points: receiving.slice(0, 2) },
    { end: earlyTurn ? 0.25 : 0.22, points: receiving.slice(1) },
    { end: 0.35, points: [how[0], howMiddle] },
    { end: earlyTurn ? 0.485 : 0.5, points: [howMiddle, how[1]] },
  ];

  if (turnProgress > 0.7) {
    segments.push({
      end: 0.7,
      points: [features[0], features[1], featuresMiddle],
    });
    segments.push({ end: turnProgress, points: [featuresMiddle, features[2]] });
  } else {
    segments.push({ end: turnProgress, points: features.slice(0, 3) });
  }

  segments.push({ end: 0.9, points: features.slice(2) });
  segments.push({ end: 0.99, points: shipping.slice(0, 4) });
  segments.push({ end: 1, points: shipping.slice(3) });

  return segments.map(({ end, points }, index) => {
    const start = segments[index - 1]?.end ?? 0;
    const { totalLength } = getPathLengths(points);

    return { start, end, points, speed: totalLength / (end - start) };
  });
}

export function measureRouteGeometry(main: HTMLElement) {
  const mainTop = main.getBoundingClientRect().top;

  function measureSection(name: string): SectionSize {
    const section = main.querySelector(`[data-route-segment="${name}"]`);

    if (!section) {
      throw new Error(`Не найден участок маршрута: ${name}`);
    }

    const rect = section.getBoundingClientRect();

    return {
      top: rect.top - mainTop,
      width: rect.width,
      height: rect.height,
    };
  }

  const geometry = getRouteGeometry(
    measureSection("receiving"),
    measureSection("how"),
    measureSection("features"),
    measureSection("shipping"),
  );

  const mainPageTop = mainTop + window.scrollY;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const lineAt70 = mainPageTop + geometry.features[1].y - maxScroll * 0.7;

  const turnProgress =
    maxScroll > 0
      ? Math.max(0.701, Math.min(0.78, 0.7 + (lineAt70 - 32) / maxScroll))
      : 0.78;
  return {
    ...geometry,
    segments: getMotionSegments(geometry, turnProgress),
  };
}

export function getRobotPosition(
  geometry: ReturnType<typeof measureRouteGeometry>,
  route: ReturnType<typeof getRouteState>,
): Point & { passedPoints: Point[] } {
  const { segments } = geometry;
  const progress = route.completedRouteProgress;
  const index = segments.findIndex((segment) => progress <= segment.end);
  const { start, end, points, speed } = segments[index];

  const previousSpeed = segments[index - 1]?.speed ?? speed;
  const nextSpeed = segments[index + 1]?.speed ?? speed;

  const startRate = (2 * previousSpeed) / (previousSpeed + speed);
  const endRate = (2 * nextSpeed) / (speed + nextSpeed);

  const t = (progress - start) / (end - start);
  const smoothProgress =
    t + t * (1 - t) * ((startRate - 1) * (1 - t) + (1 - endRate) * t);

  const currentPoints = getPassedPoints(points, smoothProgress);
  const passedPoints = [
    ...segments.slice(0, index).flatMap((segment) => segment.points),
    ...currentPoints,
  ];

  return {
    ...currentPoints[currentPoints.length - 1],
    passedPoints,
  };
}
