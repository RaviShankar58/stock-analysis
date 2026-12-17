import { Link } from "react-router-dom";
import AppHeader from "../components/AppHeader";

export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="font-display text-6xl font-semibold text-white">404</p>
        <p className="mt-3 text-slate-400">This page doesn&apos;t exist.</p>
        <Link to="/" className="chip mt-6">
          Back to home
        </Link>
      </main>
    </>
  );
}
