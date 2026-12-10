import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <section className="py-16 text-center">
      <p className="text-sm uppercase tracking-[0.3em] text-gold">404</p>
      <h1 className="mt-3 text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 text-muted">That route does not exist in the academy.</p>
      <Link to="/" className="mt-6 inline-block text-emerald hover:underline">
        Return to the dashboard
      </Link>
    </section>
  );
}
