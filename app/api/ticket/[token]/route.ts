import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getShopWaitEstimate } from "@/lib/queue";
import { isTicketAhead } from "@/lib/queue/position";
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
    .select("shop_id, number, status, is_priority, called_at, skipped_reason")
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
  let estimatedWaitLabel = "Next up";

  if (ticket.status === "waiting") {
    const { data: waitingTickets, error: waitingError } = await admin
      .from("tickets")
      .select("number, is_priority")
      .eq("shop_id", shop.id)
      .eq("status", "waiting");

    if (waitingError) {
      return NextResponse.json(
        { error: "Could not calculate queue position." },
        { status: 500 }
      );
    }

    peopleAhead = (waitingTickets ?? []).filter((candidate) =>
      isTicketAhead(candidate, ticket)
    ).length;
    position = peopleAhead + 1;

    const waitEstimate = await getShopWaitEstimate(
      shop.id,
      peopleAhead,
      shop.default_service_minutes
    );
    estimatedWaitLabel = waitEstimate.label;
  }

  return NextResponse.json(
    {
      shopName: shop.name,
      number: ticket.number,
      status: ticket.status,
      isPriority: ticket.is_priority,
      position,
      peopleAhead,
      estimatedWaitLabel,
      isShopOpen: shop.is_open,
      ...(ticket.status === "called"
        ? {
            calledAt: ticket.called_at,
            serverNow: new Date().toISOString(),
          }
        : {}),
      ...(ticket.status === "skipped"
        ? {
            skippedReason: ticket.skipped_reason,
          }
        : {}),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
