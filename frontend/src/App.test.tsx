import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

import App from "./App";

test("renders the app shell and the 404 route", () => {
  render(
    <MemoryRouter initialEntries={["/missing"]}>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getByText("DSA Academy")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Playground" }),
  ).toHaveAttribute("href", "/playground");
  expect(screen.getByText(/not found/i)).toBeInTheDocument();
});
