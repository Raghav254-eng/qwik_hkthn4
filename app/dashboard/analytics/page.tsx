import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  computeQueueStats,
  getSevenDaysAgoIstIso,
  type AnalyticsTicketRow,
} from "@/lib/queue/stats";
import { createClient } from "@/lib/supabase/server";

async function AnalyticsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("id, name")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (shopError) {
    return (
      <div className="w-full max-w-4xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-red-700">
          Could not load your shop analytics. Please refresh the page.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="w-full max-w-4xl rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-zinc-900">Analytics</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Create your shop on the dashboard first to see queue insights.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  const sinceIso = getSevenDaysAgoIstIso();
  let tickets: AnalyticsTicketRow[] = [];
  let fetchError = false;

  const withRating = await supabase
    .from("tickets")
    .select("status, joined_at, called_at, done_at, rating")
    .eq("shop_id", shop.id)
    .gte("joined_at", sinceIso)
    .order("joined_at", { ascending: true })
    .limit(5000);

  if (withRating.error) {
    // Fall back without rating if migration 005 has not been run yet.
    const withoutRating = await supabase
      .from("tickets")
      .select("status, joined_at, called_at, done_at")
      .eq("shop_id", shop.id)
      .gte("joined_at", sinceIso)
      .order("joined_at", { ascending: true })
      .limit(5000);

    if (withoutRating.error) {
      fetchError = true;
    } else {
      tickets = withoutRating.data ?? [];
    }
  } else {
    tickets = withRating.data ?? [];
  }

  if (fetchError) {
    return (
      <div className="w-full max-w-4xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-red-700">
          Could not load analytics data. Please try again.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  const stats = computeQueueStats(tickets);
  const maxHourCount = stats.busiestHours.reduce(
    (max, h) => Math.max(max, h.count),
    0
  );
  const maxDayCount = stats.last7Days.reduce(
    (max, d) => Math.max(max, d.count),
    0
  );
  const hasAny7DayServed = stats.last7Days.some((d) => d.count > 0);

  return (
    <div className="w-full max-w-4xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Analytics — {shop.name}
          </h1>
          <p className="text-sm text-zinc-600">
            Today &amp; last 7 days (IST)
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
        >
          Back to dashboard
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            Served today
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900">
            {stats.servedToday}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            Waiting now
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900">
            {stats.waitingNow}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            Skipped / no-show
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900">
            {stats.skippedToday}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            Avg wait today
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900">
            {stats.avgWaitMinutes !== null
              ? `${stats.avgWaitMinutes}m`
              : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            Avg service today
          </p>
          <p className="mt-2 text-3xl font-extrabold text-zinc-900">
            {stats.avgServiceMinutes !== null
              ? `${stats.avgServiceMinutes}m`
              : "—"}
          </p>
        </div>

        {stats.avgRating !== null && stats.ratingCount > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
              Avg rating
            </p>
            <p className="mt-2 text-3xl font-extrabold text-amber-950">
              {stats.avgRating.toFixed(1)} ★
            </p>
            <p className="mt-1 text-xs font-medium text-amber-900">
              {stats.ratingCount}{" "}
              {stats.ratingCount === 1 ? "rating" : "ratings"}
            </p>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-zinc-900">
          Busiest hours today
        </h2>
        <p className="mt-1 text-xs text-zinc-600">
          Customers who joined by hour (Asia/Kolkata)
        </p>

        {stats.busiestHours.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600">
            No data yet. Serve a few customers to see insights
          </div>
        ) : (
          <div className="mt-5 flex h-44 items-end gap-3 overflow-x-auto pb-1">
            {stats.busiestHours.map((bucket) => {
              const pct =
                maxHourCount > 0
                  ? Math.round((bucket.count / maxHourCount) * 100)
                  : 0;
              return (
                <div
                  key={bucket.hour}
                  className="flex min-w-[44px] flex-1 flex-col items-center justify-end h-full"
                >
                  <span className="mb-1 text-xs font-semibold text-zinc-700">
                    {bucket.count}
                  </span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      style={{ height: `${Math.max(pct, 6)}%` }}
                      className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                        bucket.isBusiest ? "bg-indigo-600" : "bg-indigo-200"
                      }`}
                    />
                  </div>
                  <span className="mt-2 whitespace-nowrap text-xs font-medium text-zinc-600">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-zinc-900">Last 7 days</h2>
        <p className="mt-1 text-xs text-zinc-600">Tickets served per day</p>

        {!hasAny7DayServed ? (
          <div className="mt-4 rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600">
            No data yet. Serve a few customers to see insights
          </div>
        ) : (
          <div className="mt-5 flex h-44 items-end gap-2 sm:gap-4">
            {stats.last7Days.map((day) => {
              const pct =
                maxDayCount > 0
                  ? Math.round((day.count / maxDayCount) * 100)
                  : 0;
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-1 flex-col items-center justify-end h-full min-w-0"
                >
                  <span className="mb-1 text-xs font-semibold text-zinc-700">
                    {day.count}
                  </span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      style={{
                        height: day.count > 0 ? `${Math.max(pct, 6)}%` : "2px",
                      }}
                      className={`w-full max-w-[40px] rounded-t-lg ${
                        day.count > 0 ? "bg-indigo-600" : "bg-zinc-200"
                      }`}
                    />
                  </div>
                  <span className="mt-2 truncate text-[11px] font-medium text-zinc-600 sm:text-xs">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-zinc-50 px-4 py-6 sm:py-8">
      <Suspense
        fallback={
          <div className="w-full max-w-4xl space-y-6 animate-pulse">
            <div className="h-20 rounded-2xl border border-zinc-200 bg-white" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
              <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
              <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
            </div>
            <div className="h-56 rounded-2xl border border-zinc-200 bg-white" />
          </div>
        }
      >
        <AnalyticsContent />
      </Suspense>
    </main>
  );
}
