import { NextResponse } from "next/server";
import { getTicketStatusByColumn } from "@/lib/queue";
import { createRateLimiter } from "@/lib/rate-limit";
import { tokenParamSchema } from "@/lib/validators/queue";

const isShareRateLimited = createRateLimiter(30, 60_000);

export async function GET(
  request: Request,
  context: { params: Promise<{ shareToken: string }> }
) {
  if (isShareRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const { shareToken: rawShareToken } = await context.params;
  const parsed = tokenParamSchema.safeParse(rawShareToken);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid share link." },
      { status: 400 }
    );
  }

  const result = await getTicketStatusByColumn("share_token", parsed.data);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  const ticket = result.data;

  return NextResponse.json(
    {
      shopName: ticket.shopName,
      number: ticket.number,
      status: ticket.status,
      position: ticket.position,
      peopleAhead: ticket.peopleAhead,
      estimatedWaitLabel: ticket.estimatedWaitLabel,
      isShopOpen: ticket.isShopOpen,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
