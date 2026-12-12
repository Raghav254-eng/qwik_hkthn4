import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-8 text-center">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-2xl">
          ⚡
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-zinc-900">
          Qwik
        </h1>
        <p className="mt-2 text-base text-zinc-600">
          Live digital queue for small clinics and salons.
        </p>

        <Link
          href="/login"
          className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          Owner login
        </Link>
      </div>
    </main>
  );
}
