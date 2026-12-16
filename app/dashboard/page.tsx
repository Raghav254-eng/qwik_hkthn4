import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { estimateWait, toOldestFirstDurations } from "@/lib/queue/estimate";
import { isTicketAhead } from "@/lib/queue/position";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/dashboard/actions";
import AddWalkInCard from "@/components/AddWalkInCard";
import CreateShopForm from "@/components/CreateShopForm";
import OwnerQueueControls from "@/components/OwnerQueueControls";
import ShopCard from "@/components/ShopCard";
import ShopQrCard from "@/components/ShopQrCard";

function formatJoinedTime(isoString: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(isoString));
}

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("id, name, slug, default_service_minutes, is_open")
    .eq("owner_id", user.id)
    .maybeSingle();

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");

  let calledTicket: {
    id: string;
    number: number;
    customer_name: string;
    called_at: string | null;
  } | null = null;
  let waitingTickets: {
    id: string;
    number: number;
    customer_name: string;
    is_priority: boolean;
    joinedLabel: string;
  }[] = [];
  let averageServiceMinutes = shop?.default_service_minutes ?? 10;
  let averageRatingToday: number | null = null;
  let ratingCountToday = 0;
  let queueReadError = false;

  if (shop) {
    const istDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const todayStartIso = new Date(`${istDate}T00:00:00+05:30`).toISOString();

    const [calledRes, waitingRes, doneRes, ratingsRes] = await Promise.all([
      supabase
        .from("tickets")
        .select("id, number, customer_name, called_at")
        .eq("shop_id", shop.id)
        .eq("status", "called")
        .order("called_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("tickets")
        .select("id, number, customer_name, joined_at, is_priority")
        .eq("shop_id", shop.id)
        .eq("status", "waiting")
        .order("number", { ascending: true })
        .order("joined_at", { ascending: true }),
      supabase
        .from("tickets")
        .select("called_at, done_at")
        .eq("shop_id", shop.id)
        .eq("status", "done")
        .not("called_at", "is", null)
        .not("done_at", "is", null)
        .order("done_at", { ascending: false })
        .limit(10),
      supabase
        .from("tickets")
        .select("rating")
        .eq("shop_id", shop.id)
        .not("rating", "is", null)
        .gte("done_at", todayStartIso),
    ]);

    if (
      calledRes.error ||
      waitingRes.error ||
      doneRes.error ||
      ratingsRes.error
    ) {
      queueReadError = true;
    } else {
      calledTicket = calledRes.data;
      waitingTickets = (waitingRes.data ?? [])
        .map((ticket) => ({
          id: ticket.id,
          number: ticket.number,
          customer_name: ticket.customer_name,
          is_priority: ticket.is_priority,
          joinedLabel: formatJoinedTime(ticket.joined_at),
        }))
        .sort((a, b) =>
          isTicketAhead(a, b) ? -1 : isTicketAhead(b, a) ? 1 : 0
        );
      averageServiceMinutes = estimateWait(
        0,
        toOldestFirstDurations(doneRes.data),
        shop.default_service_minutes
      ).avgMinutes;

      const ratings = (ratingsRes.data ?? [])
        .map((row) => row.rating)
        .filter((r): r is number => typeof r === "number");
      if (ratings.length > 0) {
        ratingCountToday = ratings.length;
        averageRatingToday =
          ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
      }
    }
  }

  return (
    <div className="w-full max-w-4xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Welcome
          </h1>
          <p className="text-sm text-zinc-600">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/analytics"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-100"
          >
            Analytics
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              Log out
            </button>
          </form>
        </div>
      </header>

      {shopError ? (
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p role="alert" className="text-sm text-red-600">
            Could not load your shop. Please refresh the page.
          </p>
        </section>
      ) : !shop ? (
        <section className="mx-auto max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <CreateShopForm />
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              {queueReadError ? (
                <p role="alert" className="text-sm text-red-600">
                  Could not load queue tickets. Please refresh the page.
                </p>
              ) : (
                <OwnerQueueControls
                  shopId={shop.id}
                  averageServiceMinutes={averageServiceMinutes}
                  averageRatingToday={averageRatingToday}
                  ratingCountToday={ratingCountToday}
                  calledTicket={calledTicket}
                  serverNow={new Date().toISOString()}
                  waitingTickets={waitingTickets}
                />
              )}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <AddWalkInCard appUrl={appUrl} />
            </section>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <ShopCard
                shop={shop}
                joinUrl={`${appUrl}/q/${shop.slug}`}
                displayUrl={`${appUrl}/display/${shop.slug}`}
              />
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <ShopQrCard
                shopName={shop.name}
                slug={shop.slug}
                joinUrl={`${appUrl}/q/${shop.slug}`}
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-zinc-50 px-4 py-6 sm:py-8">
      <Suspense
        fallback={
          <div className="w-full max-w-4xl space-y-6 animate-pulse">
            <div className="h-20 rounded-2xl border border-zinc-200 bg-white" />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-72 rounded-2xl border border-zinc-200 bg-white lg:col-span-7" />
              <div className="h-72 rounded-2xl border border-zinc-200 bg-white lg:col-span-5" />
            </div>
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </main>
  );
}
