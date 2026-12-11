import Link from "next/link";

export default function QueueNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-zinc-900">Queue not found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          We could not find a shop with that link. Please check the QR code or
          ask the staff for the right link.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
