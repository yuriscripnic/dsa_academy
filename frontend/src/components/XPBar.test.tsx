import { render, screen } from "@testing-library/react";

import { XPBar } from "./XPBar";

test("reports the percentage into the current level", () => {
  render(<XPBar level={2} xpIntoLevel={250} xpForNext={750} />);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
});
