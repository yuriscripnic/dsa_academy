import { NavLink, Outlet } from "react-router-dom";

import { useMediaQuery } from "../hooks/useMediaQuery";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/patterns", label: "Patterns", end: false },
  { to: "/quiz", label: "Quiz", end: false },
  { to: "/interview", label: "Interview", end: false },
  { to: "/playground", label: "Playground", end: false },
];

export function AppShell() {
  const isPhone = useMediaQuery("(max-width: 767px)");

  return (
    <div className="flex min-h-screen flex-col bg-ink text-parchment">
      <header className="safe-top border-b border-white/10 bg-panel/80 backdrop-blur">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6 md:py-4 ${
            isPhone ? "" : "gap-4"
          }`}
        >
          <NavLink
            to="/"
            end
            className="text-lg font-semibold tracking-wide text-gold"
          >
            DSA Academy
          </NavLink>
          {isPhone ? null : (
            <nav
              aria-label="Primary"
              className="flex gap-5 text-sm text-muted"
            >
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    isActive ? "text-gold" : "hover:text-parchment"
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-4 md:px-6 md:pt-8 ${
          isPhone ? "pb-24" : "pb-4 md:pb-8"
        }`}
      >
        <Outlet />
      </main>
      {isPhone ? (
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-panel/95 backdrop-blur md:hidden"
        >
          <div className="safe-bottom grid grid-cols-5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `touch-target-y flex min-h-14 items-center justify-center px-1 text-center text-xs ${
                    isActive ? "text-gold" : "text-muted"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
