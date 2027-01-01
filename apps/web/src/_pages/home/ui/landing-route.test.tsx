import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingRoute } from "./landing-route";

const sections = {
  receiving: { top: 80, height: 960 },
  how: { top: 1040, height: 1360 },
  features: { top: 2400, height: 1056 },
  shipping: { top: 3456, height: 624 },
};

beforeEach(() => {
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("scrollY", 2329);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    4240,
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const name = this.dataset.routeSegment as keyof typeof sections;
      const section = sections[name];

      if (section) {
        return new DOMRect(
          0,
          section.top - window.scrollY,
          1440,
          section.height,
        );
      }

      if (this.tagName === "MAIN") {
        return new DOMRect(0, 80 - window.scrollY, 1440, 4000);
      }

      return new DOMRect();
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private notified = false;

      constructor(private callback: () => void) {}

      observe() {
        if (!this.notified) {
          this.notified = true;
          this.callback();
        }
      }

      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderRoute() {
  return render(
    <LandingRoute>
      <div data-route-segment="receiving" />
      <div data-route-segment="how" />
      <div data-route-segment="features" />
      <div data-route-segment="shipping" />
    </LandingRoute>,
  );
}

function getRouteSnapshot(container: HTMLElement) {
  const robot = container.querySelector<HTMLElement>("main > span.z-20");
  const line = container.querySelector("polyline");

  if (!robot || !line) {
    throw new Error("Робот или линия маршрута не найдены");
  }

  return {
    robotX: robot.style.left,
    robotY: robot.style.top,
    hasCargo: Boolean(robot.querySelector("span.absolute.top-0")),
    passedRoute: line.getAttribute("points"),
  };
}

describe("Пересчёт маршрута при изменении высоты окна", () => {
  it("сохраняет одинаковое состояние после изменения высоты и новой загрузки", async () => {
    const page = renderRoute();

    const initial = await waitFor(() => getRouteSnapshot(page.container));

    vi.stubGlobal("innerHeight", 720);

    await act(async () => {
      fireEvent.resize(window);

      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });
    });

    const afterResize = await waitFor(() => {
      const snapshot = getRouteSnapshot(page.container);

      expect(snapshot.robotX).not.toBe(initial.robotX);

      return snapshot;
    });

    page.unmount();

    const reloadedPage = renderRoute();

    const afterReload = await waitFor(() =>
      getRouteSnapshot(reloadedPage.container),
    );

    expect(afterResize).toEqual(afterReload);
  });
});

describe("Поворот маршрута в низком окне", () => {
  it("робот достигает правого поворота, пока он виден", async () => {
    vi.stubGlobal("innerHeight", 720);
    vi.stubGlobal("scrollY", 2464);

    const page = renderRoute();

    const snapshot = await waitFor(() => getRouteSnapshot(page.container));

    expect(snapshot.robotX).toBe("1320px");
    expect(
      Number.parseFloat(snapshot.robotY) + 80 - window.scrollY,
    ).toBeGreaterThanOrEqual(20);
    expect(snapshot.hasCargo).toBe(true);
  });
});

describe("Положение робота в окне 1440 × 900", () => {
  it("на 70% прокрутки находится посередине горизонтального участка с грузом", async () => {
    vi.stubGlobal("innerHeight", 900);
    vi.stubGlobal("scrollY", 2338);

    const page = renderRoute();

    const snapshot = await waitFor(() => getRouteSnapshot(page.container));

    expect(snapshot.robotX).toBe("720px");
    expect(snapshot.hasCargo).toBe(true);
  });
});

it("не перескакивает при изменении высоты окна на 1 пиксель", async () => {
  vi.stubGlobal("innerHeight", 891);
  vi.stubGlobal("scrollY", 2344);

  const page = renderRoute();
  const before = await waitFor(() => getRouteSnapshot(page.container));

  vi.stubGlobal("innerHeight", 892);

  await act(async () => {
    fireEvent.resize(window);
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  });

  const after = getRouteSnapshot(page.container);
  const distance = Math.abs(
    Number.parseFloat(after.robotX) - Number.parseFloat(before.robotX),
  );

  expect(distance).toBeLessThan(40);
});
