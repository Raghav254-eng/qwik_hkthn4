import { NextResponse } from "next/server";
import { getTicketStatusByColumn } from "@/lib/queue";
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

  const result = await getTicketStatusByColumn("token", parsed.data);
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
      isPriority: ticket.isPriority,
      position: ticket.position,
      peopleAhead: ticket.peopleAhead,
      estimatedWaitLabel: ticket.estimatedWaitLabel,
      isShopOpen: ticket.isShopOpen,
      shareToken: ticket.shareToken,
      hasRated: ticket.hasRated,
      ...(ticket.status === "called"
        ? {
            calledAt: ticket.calledAt,
            serverNow: new Date().toISOString(),
          }
        : {}),
      ...(ticket.status === "skipped"
        ? {
            skippedReason: ticket.skippedReason,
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
