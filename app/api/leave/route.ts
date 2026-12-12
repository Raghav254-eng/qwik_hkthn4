import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { leaveQueueSchema } from "@/lib/validators/queue";

const isLeaveRateLimited = createRateLimiter(15, 60_000);

export async function POST(request: Request) {
  if (isLeaveRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = leaveQueueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid token." },
      { status: 400 }
    );
  }

  const { token } = parsed.data;
  const admin = createAdminClient();

  const { data: ticket, error: findError } = await admin
    .from("tickets")
    .select("id, status")
    .eq("token", token)
    .maybeSingle();

  if (findError) {
    return NextResponse.json(
      { error: "Could not update your ticket. Please try again." },
      { status: 500 }
    );
  }

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  if (ticket.status !== "waiting") {
    return NextResponse.json(
      { error: "You can only leave the queue while waiting." },
      { status: 409 }
    );
  }

  const { data: updated, error: updateError } = await admin
    .from("tickets")
    .update({ status: "left" })
    .eq("id", ticket.id)
    .eq("status", "waiting")
    .select("status")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: "Could not leave the queue. Please try again." },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "Your ticket status just changed. Please refresh." },
      { status: 409 }
    );
  }

  return NextResponse.json({ status: "left" });
}
