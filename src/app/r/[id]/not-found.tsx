import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9] px-4">
      <div className="max-w-md text-center space-y-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500">
          404 · Report not found
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          We couldn&apos;t find that audit link.
        </h1>
        <p className="text-sm text-slate-600">
          It may have expired or the URL might be incomplete. You can run a fresh cost audit in
          under a minute — no login required.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          Start a new audit
        </Link>
      </div>
    </div>
  );
}
