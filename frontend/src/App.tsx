import { Route, Routes } from "react-router-dom";

import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { Interview } from "./pages/Interview";
import { NotFound } from "./pages/NotFound";
import { Patterns } from "./pages/Patterns";
import { Playground } from "./pages/Playground";
import { Problem } from "./pages/Problem";
import { Quiz } from "./pages/Quiz";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="patterns" element={<Patterns />} />
        <Route path="quiz" element={<Quiz />} />
        <Route path="interview" element={<Interview />} />
        <Route path="interview/:id" element={<Interview />} />
        <Route path="playground" element={<Playground />} />
        <Route path="playground/:project" element={<Playground />} />
        <Route
          path="playground/:project/stages/:stage"
          element={<Playground />}
        />
        <Route path="problems/:slug" element={<Problem />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
