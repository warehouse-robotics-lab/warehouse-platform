import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "./home-page";

beforeEach(() => {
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
