import { usePageTitle } from "@/lib/hooks";

/** Safety net for unknown routes. */
export default function NotFound() {
  usePageTitle("Page not found");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold text-brand-600">404</p>
      <h1 className="text-lg font-semibold text-slate-900">Page not found</h1>
      <p className="max-w-sm text-sm text-slate-500">
        The page you are looking for doesn't exist or has been moved.
      </p>
      <a
        href="/dashboard"
        className="mt-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#e6e8ea]"
      >
        Go to dashboard
      </a>
    </div>
  );
}
