import { Link, Outlet } from "react-router-dom";

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-parchment">
      <header className="border-b border-white/10 bg-panel/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="text-lg font-semibold tracking-wide text-gold">
            DSA Academy
          </Link>
          <nav className="flex gap-5 text-sm text-muted">
            <Link to="/" className="hover:text-parchment">
              Dashboard
            </Link>
            <Link to="/patterns" className="hover:text-parchment">
              Patterns
            </Link>
            <Link to="/quiz" className="hover:text-parchment">
              Quiz
            </Link>
            <Link to="/interview" className="hover:text-parchment">
              Interview
            </Link>
            <Link to="/playground" className="hover:text-parchment">
              Playground
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
