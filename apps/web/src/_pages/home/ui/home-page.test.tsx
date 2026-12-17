import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "./home-page";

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
