import { describe, expect, it } from "vitest";
import {
  getRouteState,
  getScrollProgress,
  isRouteAnimationEnabled,
} from "./landing-route-animation";

describe("Прогресс прокрутки лендинга", () => {
  it("возвращает 0 в начале страницы", () => {
    expect(getScrollProgress(0, 3000, 900)).toBe(0);
  });

  it("возвращает 0.35 при прокрутке на 35%", () => {
    expect(getScrollProgress(735, 3000, 900)).toBeCloseTo(0.35);
  });

  it("возвращает 0.7 при прокрутке на 70%", () => {
    expect(getScrollProgress(1470, 3000, 900)).toBeCloseTo(0.7);
  });

  it("возвращает 1 в конце страницы", () => {
    expect(getScrollProgress(2100, 3000, 900)).toBe(1);
  });

  it("возвращает 1 при погрешности прокрутки менее пикселя", () => {
    expect(getScrollProgress(2099.5, 3000, 900)).toBe(1);
  });

  it("возвращает 0, если страница не прокручивается", () => {
    expect(getScrollProgress(0, 900, 900)).toBe(0);
  });

  it("не возвращает прогресс меньше 0", () => {
    expect(getScrollProgress(-50, 3000, 900)).toBe(0);
  });

  it("не возвращает прогресс больше 1", () => {
    expect(getScrollProgress(2200, 3000, 900)).toBe(1);
  });
});

describe("Условия включения анимации", () => {
  it("отключает анимацию на ширине 1023 px", () => {
    expect(isRouteAnimationEnabled(1023, false)).toBe(false);
  });

  it("включает анимацию на ширине 1024 px", () => {
    expect(isRouteAnimationEnabled(1024, false)).toBe(true);
  });

  it("отключает анимацию при уменьшении движения", () => {
    expect(isRouteAnimationEnabled(1440, true)).toBe(false);
  });

  it("отключает анимацию на мобильном экране 390 px", () => {
    expect(isRouteAnimationEnabled(390, false)).toBe(false);
  });

  it("включает анимацию на десктопе 1440 px", () => {
    expect(isRouteAnimationEnabled(1440, false)).toBe(true);
  });
});

describe("Состояния маршрута доставки", () => {
  it("показывает свободного робота и груз на Приёмке при 0%", () => {
    expect(getRouteState(0)).toMatchObject({
      robotStatus: "idle",
      cargoLocation: "receiving",
      routeSegment: "receiving",
    });
  });

  it("показывает доставленный груз и свободного робота при 100%", () => {
    expect(getRouteState(1)).toMatchObject({
      robotStatus: "idle",
      cargoLocation: "shipping",
      routeSegment: "shipping",
    });
  });

  it("показывает робота с грузом в секции Как это работает при 35%", () => {
    expect(getRouteState(0.35)).toMatchObject({
      robotStatus: "carrying",
      cargoLocation: "robot",
      routeSegment: "how",
      segmentProgress: 0.5,
    });
  });

  it("показывает робота с грузом над секцией Возможности при 70%", () => {
    expect(getRouteState(0.7)).toMatchObject({
      robotStatus: "carrying",
      cargoLocation: "robot",
      routeSegment: "features",
      segmentProgress: 0.5,
    });
  });

  it("возвращает одинаковое состояние при повторном достижении 35%", () => {
    const initialState = structuredClone(getRouteState(0.35));

    getRouteState(0.7);
    getRouteState(1);

    expect(getRouteState(0.35)).toEqual(initialState);
  });

  it("показывает постепенное получение груза на Приёмке", () => {
    expect(getRouteState(0)).toMatchObject({
      robotStatus: "idle",
      cargoLocation: "receiving",
    });

    const states = Array.from({ length: 349 }, (_, index) =>
      getRouteState((index + 1) / 1000),
    );
    const transfers = states.filter(
      (state) => state.cargoLocation === "transferring",
    );

    expect(transfers.length).toBeGreaterThanOrEqual(2);

    const first = transfers[0]!;
    const last = transfers[transfers.length - 1]!;

    for (const state of [first, last]) {
      expect(state).toMatchObject({
        robotStatus: "working",
        cargoLocation: "transferring",
        routeSegment: "receiving",
      });
      expect(state.transferProgress).toBeGreaterThan(0);
      expect(state.transferProgress).toBeLessThan(1);
    }

    expect(last.transferProgress).toBeGreaterThan(first.transferProgress);

    expect(getRouteState(0.35)).toMatchObject({
      robotStatus: "carrying",
      cargoLocation: "robot",
    });
  });

  it("показывает постепенную передачу груза на Отгрузке", () => {
    expect(getRouteState(0.7)).toMatchObject({
      robotStatus: "carrying",
      cargoLocation: "robot",
    });

    const states = Array.from({ length: 299 }, (_, index) =>
      getRouteState((701 + index) / 1000),
    );
    const transfers = states.filter(
      (state) => state.cargoLocation === "transferring",
    );

    expect(transfers.length).toBeGreaterThanOrEqual(2);

    const first = transfers[0]!;
    const last = transfers[transfers.length - 1]!;

    for (const state of [first, last]) {
      expect(state).toMatchObject({
        robotStatus: "working",
        cargoLocation: "transferring",
        routeSegment: "shipping",
      });
      expect(state.transferProgress).toBeGreaterThan(0);
      expect(state.transferProgress).toBeLessThan(1);
    }

    expect(last.transferProgress).toBeGreaterThan(first.transferProgress);

    expect(getRouteState(1)).toMatchObject({
      robotStatus: "idle",
      cargoLocation: "shipping",
    });
  });

  it("подсвечивает пройденный участок маршрута", () => {
    const atStart = getRouteState(0).completedRouteProgress;
    const at35 = getRouteState(0.35).completedRouteProgress;
    const at70 = getRouteState(0.7).completedRouteProgress;
    const atEnd = getRouteState(1).completedRouteProgress;

    expect(atStart).toBe(0);
    expect(at35).toBeGreaterThan(atStart);
    expect(at70).toBeGreaterThan(at35);
    expect(atEnd).toBeGreaterThan(at70);
    expect(atEnd).toBe(1);

    expect(getRouteState(0.35).completedRouteProgress).toBe(at35);
    expect(getRouteState(0).completedRouteProgress).toBe(0);
  });
});
