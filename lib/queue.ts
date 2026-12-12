import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  estimateWait,
  toOldestFirstDurations,
  type WaitEstimate,
} from "@/lib/queue/estimate";
import { isTicketAhead } from "@/lib/queue/position";

export type PublicTicketRecord = {
  shopName: string;
  number: number;
  status: string;
  isPriority: boolean;
  position: number;
  peopleAhead: number;
  estimatedWaitLabel: string;
  isShopOpen: boolean;
  shareToken: string;
  calledAt: string | null;
  skippedReason: string | null;
  hasRated: boolean;
};

/**
 * Loads the shop's last 10 finished tickets via the admin client and
 * returns the wait estimate using the shared estimateWait helper.
 */
export async function getShopWaitEstimate(
  shopId: string,
  peopleAhead: number,
  defaultServiceMinutes: number
): Promise<WaitEstimate> {
  const admin = createAdminClient();

  const { data: finishedTickets, error } = await admin
    .from("tickets")
    .select("called_at, done_at")
    .eq("shop_id", shopId)
    .eq("status", "done")
    .not("called_at", "is", null)
    .not("done_at", "is", null)
    .order("done_at", { ascending: false })
    .limit(10);

  if (error) {
    return estimateWait(peopleAhead, [], defaultServiceMinutes);
  }

  const durations = toOldestFirstDurations(finishedTickets);
  return estimateWait(peopleAhead, durations, defaultServiceMinutes);
}

/**
 * Shared server-only lookup for both GET /api/ticket/[token] and GET /api/share/[shareToken].
 */
export async function getTicketStatusByColumn(
  column: "token" | "share_token",
  value: string
): Promise<
  | { ok: true; data: PublicTicketRecord }
  | { ok: false; status: 404 | 500; error: string }
> {
  const admin = createAdminClient();

  const { data: ticket, error: ticketError } = await admin
    .from("tickets")
    .select(
      "shop_id, number, status, is_priority, called_at, skipped_reason, share_token, rating"
    )
    .eq(column, value)
    .maybeSingle();

  if (ticketError) {
    return {
      ok: false,
      status: 500,
      error: "Could not load ticket. Please try again.",
    };
  }

  if (!ticket) {
    return { ok: false, status: 404, error: "Ticket not found." };
  }

  const { data: shop, error: shopError } = await admin
    .from("shops")
    .select("id, name, default_service_minutes, is_open")
    .eq("id", ticket.shop_id)
    .maybeSingle();

  if (shopError || !shop) {
    return {
      ok: false,
      status: 500,
      error: "Could not load shop details.",
    };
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
      return {
        ok: false,
        status: 500,
        error: "Could not calculate queue position.",
      };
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

  return {
    ok: true,
    data: {
      shopName: shop.name,
      number: ticket.number,
      status: ticket.status,
      isPriority: ticket.is_priority,
      position,
      peopleAhead,
      estimatedWaitLabel,
      isShopOpen: shop.is_open,
      shareToken: ticket.share_token,
      calledAt: ticket.called_at,
      skippedReason: ticket.skipped_reason,
      hasRated: ticket.rating !== null,
    },
  };
}
