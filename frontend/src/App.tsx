import { Route, Routes } from "react-router-dom";

import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { NotFound } from "./pages/NotFound";
import { Patterns } from "./pages/Patterns";

function ProblemPlaceholder() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">Problem</h1>
      <p className="mt-2 text-muted">The workspace arrives in the next task.</p>
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="patterns" element={<Patterns />} />
        <Route path="problems/:slug" element={<ProblemPlaceholder />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
