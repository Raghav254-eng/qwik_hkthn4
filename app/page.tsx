import Link from "next/link";

const STEPS = [
  {
    step: "1",
    title: "Scan the QR",
    description:
      "Point your phone camera at the clinic or salon QR code at the desk.",
  },
  {
    step: "2",
    title: "Get your token",
    description:
      "Type your first name and get an instant digital token number.",
  },
  {
    step: "3",
    title: "Watch your turn",
    description:
      "See your live position and estimated wait time right on your phone.",
  },
];

const CUSTOMER_BENEFITS = [
  "No app download or account signup required",
  "Live position and wait time updates every 5 seconds",
  "Clear alert on your phone the moment it is your turn",
];

const OWNER_BENEFITS = [
  "Set up your queue and printable QR poster in under a minute",
  "One-tap Call next, Done, and Skip controls from phone or laptop",
  "Open or close your queue anytime with a single toggle",
];

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-zinc-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-base">
              ⚡
            </span>
            Qwik
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            Owner login
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-12 px-4 py-12 sm:py-16">
        <section className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
            Skip the crowded waiting room.
          </h1>
          <p className="mt-4 text-base text-zinc-600 sm:text-lg">
            A live digital queue for small clinics and salons — customers scan a
            QR code and watch their turn from anywhere.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              Owner login
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-6 py-3 text-base font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              See how it works
            </a>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-8">
          <h2 className="text-center text-2xl font-bold tracking-tight text-zinc-900">
            How it works
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-zinc-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-600">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-zinc-900">For customers</h2>
            <ul className="mt-4 space-y-3 text-sm text-zinc-700">
              {CUSTOMER_BENEFITS.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="mt-0.5 font-bold text-indigo-600">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-zinc-900">For shop owners</h2>
            <ul className="mt-4 space-y-3 text-sm text-zinc-700">
              {OWNER_BENEFITS.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="mt-0.5 font-bold text-indigo-600">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-center">
          <p className="text-sm font-medium text-zinc-800">
            Privacy first: only a first name is collected — no phone numbers,
            emails, or accounts needed to join a queue.
          </p>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-zinc-600 sm:flex-row">
          <span className="font-semibold text-zinc-900">Qwik</span>
          <span>Built for Rack It Up 2026</span>
        </div>
      </footer>
    </div>
  );
}
