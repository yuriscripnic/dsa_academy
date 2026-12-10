import { Route, Routes } from "react-router-dom";

import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { NotFound } from "./pages/NotFound";
import { Patterns } from "./pages/Patterns";
import { Problem } from "./pages/Problem";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="patterns" element={<Patterns />} />
        <Route path="problems/:slug" element={<Problem />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
