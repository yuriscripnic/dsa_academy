import { Link, Outlet, Route, Routes } from "react-router-dom";

import { NotFound } from "./pages/NotFound";

function Shell() {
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
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <section>
      <h1 className="text-2xl font-semibold text-parchment">{title}</h1>
      <p className="mt-2 text-muted">This area arrives in a later task.</p>
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Placeholder title="Dashboard" />} />
        <Route path="patterns" element={<Placeholder title="Patterns" />} />
        <Route path="problems/:slug" element={<Placeholder title="Problem" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
