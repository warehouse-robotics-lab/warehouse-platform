import userEvent from "@testing-library/user-event";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "./home-page";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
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
  vi.unstubAllGlobals();
});

describe("Секция «Как это работает»", () => {
  it("связывает ссылки в шапке и на первом экране с секцией", () => {
    render(<HomePage />);

    const header = screen.getByRole("banner");
    const main = screen.getByRole("main");
    const linkName = { name: "Как это работает" };

    expect(within(header).getByRole("link", linkName)).toHaveAttribute(
      "href",
      "#how",
    );
    expect(within(main).getByRole("link", linkName)).toHaveAttribute(
      "href",
      "#how",
    );
    expect(
      within(main).getByRole("region", {
        name: "От пустой сетки до доставки — три шага",
      }),
    ).toHaveAttribute("id", "how");
  });
});

describe("Тема лендинга", () => {
  it("открывает лендинг в светлой теме", () => {
    render(<HomePage />);

    const toggle = screen.getByRole("button", {
      name: "Включить тёмную тему",
    });

    expect(toggle.closest("[data-landing-theme]")).toHaveAttribute(
      "data-landing-theme",
      "light",
    );
  });

  it("переключает тему в обе стороны и меняет иконку кнопки", async () => {
    const user = userEvent.setup();

    render(<HomePage />);

    const toggle = screen.getByRole("button", {
      name: "Включить тёмную тему",
    });
    const landing = toggle.closest("[data-landing-theme]");

    expect(toggle.querySelector("svg.lucide-moon")).toBeInTheDocument();

    await user.click(toggle);

    expect(landing).toHaveAttribute("data-landing-theme", "dark");
    expect(toggle).toHaveAccessibleName("Включить светлую тему");
    expect(toggle.querySelector("svg.lucide-sun")).toBeInTheDocument();

    await user.click(toggle);

    expect(landing).toHaveAttribute("data-landing-theme", "light");
    expect(toggle).toHaveAccessibleName("Включить тёмную тему");
    expect(toggle.querySelector("svg.lucide-moon")).toBeInTheDocument();
  });

  it("переключает тему с клавиатуры и сохраняет фокус на кнопке", async () => {
    const user = userEvent.setup();

    render(<HomePage />);

    const toggle = screen.getByRole("button", {
      name: "Включить тёмную тему",
    });
    const landing = toggle.closest("[data-landing-theme]");

    toggle.focus();

    await user.keyboard("{Enter}");

    expect(landing).toHaveAttribute("data-landing-theme", "dark");
    expect(toggle).toHaveFocus();

    await user.keyboard(" ");

    expect(landing).toHaveAttribute("data-landing-theme", "light");
    expect(toggle).toHaveFocus();
  });
});
