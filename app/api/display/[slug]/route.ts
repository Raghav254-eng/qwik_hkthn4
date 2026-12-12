import { NextResponse } from "next/server";
import { z } from "zod";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getShopWaitEstimate } from "@/lib/queue";
import { isTicketAhead } from "@/lib/queue/position";

const isDisplayRateLimited = createRateLimiter(30, 60_000);

const slugParamSchema = z.string().trim().min(1).max(100);

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  if (isDisplayRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const { slug: rawSlug } = await context.params;
  const parsed = slugParamSchema.safeParse(rawSlug);
  if (!parsed.success) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data: shop, error: shopError } = await admin
    .from("shops")
    .select("id, name, default_service_minutes, is_open")
    .eq("slug", parsed.data)
    .maybeSingle();

  if (shopError) {
    return NextResponse.json(
      { error: "Could not load display board." },
      { status: 500 }
    );
  }

  if (!shop) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  const [calledRes, waitingRes] = await Promise.all([
    admin
      .from("tickets")
      .select("number")
      .eq("shop_id", shop.id)
      .eq("status", "called")
      .order("called_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("tickets")
      .select("number, is_priority")
      .eq("shop_id", shop.id)
      .eq("status", "waiting"),
  ]);

  if (calledRes.error || waitingRes.error) {
    return NextResponse.json(
      { error: "Could not load queue data." },
      { status: 500 }
    );
  }

  const sortedWaiting = [...(waitingRes.data ?? [])].sort((a, b) =>
    isTicketAhead(a, b) ? -1 : isTicketAhead(b, a) ? 1 : 0
  );

  const waitingCount = sortedWaiting.length;
  const next = sortedWaiting.slice(0, 5).map((ticket) => ticket.number);
  const waitEstimate = await getShopWaitEstimate(
    shop.id,
    waitingCount,
    shop.default_service_minutes
  );

  return NextResponse.json(
    {
      shopName: shop.name,
      isOpen: shop.is_open,
      nowServing: calledRes.data?.number ?? null,
      next,
      waitingCount,
      newPersonWaitLabel: waitEstimate.label,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
