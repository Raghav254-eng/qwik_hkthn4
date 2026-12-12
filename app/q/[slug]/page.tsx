import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getShopWaitEstimate } from "@/lib/queue";
import { isTicketAhead } from "@/lib/queue/position";
import JoinQueueForm from "@/components/JoinQueueForm";

async function ShopJoinContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const admin = createAdminClient();

  const { data: shop, error: shopError } = await admin
    .from("shops")
    .select("id, name, slug, default_service_minutes, is_open")
    .eq("slug", slug)
    .maybeSingle();

  if (shopError) {
    throw new Error("Failed to load queue details.");
  }

  if (!shop) {
    notFound();
  }

  const { data: waitingTickets, error: waitingError } = await admin
    .from("tickets")
    .select("number, is_priority")
    .eq("shop_id", shop.id)
    .eq("status", "waiting");

  if (waitingError) {
    throw new Error("Failed to load queue count.");
  }

  const newJoiner = { number: Number.MAX_SAFE_INTEGER, is_priority: false };
  const peopleWaiting = (waitingTickets ?? []).filter((candidate) =>
    isTicketAhead(candidate, newJoiner)
  ).length;
  const waitEstimate = await getShopWaitEstimate(
    shop.id,
    peopleWaiting,
    shop.default_service_minutes
  );

  return (
    <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          {shop.name}
        </h1>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
            shop.is_open
              ? "bg-emerald-100 text-emerald-800"
              : "bg-zinc-200 text-zinc-700"
          }`}
        >
          {shop.is_open ? "Open" : "Closed"}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 text-center">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Waiting
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-900">
            {peopleWaiting}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Est. wait
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-900">
            {waitEstimate.label}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <JoinQueueForm slug={shop.slug} isOpen={shop.is_open} />
      </div>
    </div>
  );
}

export default function JoinPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <Suspense
        fallback={
          <div className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm animate-pulse">
            <div className="h-7 w-2/3 rounded-lg bg-zinc-200" />
            <div className="h-20 rounded-xl bg-zinc-100" />
            <div className="h-12 rounded-xl bg-zinc-200" />
          </div>
        }
      >
        <ShopJoinContent params={params} />
      </Suspense>
    </main>
  );
}
