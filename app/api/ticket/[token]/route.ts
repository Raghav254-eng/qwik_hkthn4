import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estimateWaitMinutes, getAverageServiceMinutes } from "@/lib/queue";
import { tokenParamSchema } from "@/lib/validators/queue";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await context.params;
  const parsed = tokenParamSchema.safeParse(rawToken);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid ticket token." },
      { status: 400 }
    );
  }

  const token = parsed.data;
  const admin = createAdminClient();

  const { data: ticket, error: ticketError } = await admin
    .from("tickets")
    .select("shop_id, number, status")
    .eq("token", token)
    .maybeSingle();

  if (ticketError) {
    return NextResponse.json(
      { error: "Could not load ticket. Please try again." },
      { status: 500 }
    );
  }

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  const { data: shop, error: shopError } = await admin
    .from("shops")
    .select("id, name, default_service_minutes, is_open")
    .eq("id", ticket.shop_id)
    .maybeSingle();

  if (shopError || !shop) {
    return NextResponse.json(
      { error: "Could not load shop details." },
      { status: 500 }
    );
  }

  let peopleAhead = 0;
  let position = 0;
  let estimatedWaitMinutes = 0;

  if (ticket.status === "waiting") {
    const { count, error: countError } = await admin
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shop.id)
      .eq("status", "waiting")
      .lt("number", ticket.number);

    if (countError) {
      return NextResponse.json(
        { error: "Could not calculate queue position." },
        { status: 500 }
      );
    }

    peopleAhead = count ?? 0;
    position = peopleAhead + 1;

    const avgMinutes = await getAverageServiceMinutes(
      shop.id,
      shop.default_service_minutes
    );
    estimatedWaitMinutes = estimateWaitMinutes(peopleAhead, avgMinutes);
  }

  return NextResponse.json(
    {
      shopName: shop.name,
      number: ticket.number,
      status: ticket.status,
      position,
      peopleAhead,
      estimatedWaitMinutes,
      isShopOpen: shop.is_open,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
