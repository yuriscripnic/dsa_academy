import { render, screen } from "@testing-library/react";

import { MistakePicker } from "./MistakePicker";

test("offers all nine classifications", () => {
  render(<MistakePicker selected={null} onSelect={() => {}} />);
  expect(screen.getAllByRole("button")).toHaveLength(9);
});
