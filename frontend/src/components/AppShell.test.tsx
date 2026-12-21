import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, test } from "vitest";

import { installMatchMedia } from "../test/media";
import { AppShell } from "./AppShell";

afterEach(() => {
  cleanup();
  // Restore jsdom default (no matchMedia implementation).
  delete (window as { matchMedia?: unknown }).matchMedia;
});

function renderShell() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<p>Dashboard content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

test("desktop layout keeps header navigation only", () => {
  renderShell();
  expect(screen.getByText("DSA Academy")).toBeInTheDocument();
  expect(screen.getByText("Dashboard content")).toBeInTheDocument();
  const navs = screen.getAllByRole("navigation", { name: "Primary" });
  expect(navs).toHaveLength(1);
  expect(screen.getAllByRole("link", { name: "Playground" })).toHaveLength(1);
});

test("phone layout moves primary navigation to a bottom bar", () => {
  installMatchMedia((query) => query.includes("max-width: 767px"));
  renderShell();
  expect(screen.getByText("DSA Academy")).toBeInTheDocument();
  expect(screen.getByText("Dashboard content")).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Primary" });
  expect(nav.className).toContain("fixed");
  for (const label of ["Dashboard", "Patterns", "Quiz", "Interview", "Playground"]) {
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", expect.any(String));
  }
});
