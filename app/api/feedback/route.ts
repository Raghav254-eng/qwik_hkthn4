import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { feedbackSchema } from "@/lib/validators/queue";

const isFeedbackRateLimited = createRateLimiter(15, 60_000);

export async function POST(request: Request) {
  if (isFeedbackRateLimited(request)) {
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

  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid feedback." },
      { status: 400 }
    );
  }

  const { token, rating } = parsed.data;
  const admin = createAdminClient();

  const { data: ticket, error: findError } = await admin
    .from("tickets")
    .select("id, status, rating")
    .eq("token", token)
    .maybeSingle();

  if (findError) {
    return NextResponse.json(
      { error: "Could not save your rating. Please try again." },
      { status: 500 }
    );
  }

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  if (ticket.status !== "done") {
    return NextResponse.json(
      { error: "Feedback is only available after your visit is done." },
      { status: 409 }
    );
  }

  if (ticket.rating !== null) {
    return NextResponse.json(
      { error: "You have already rated this visit." },
      { status: 409 }
    );
  }

  const { data: updated, error: updateError } = await admin
    .from("tickets")
    .update({ rating })
    .eq("id", ticket.id)
    .eq("status", "done")
    .is("rating", null)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: "Could not save your rating. Please try again." },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "You have already rated this visit." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true });
}
