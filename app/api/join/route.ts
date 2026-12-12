import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { joinQueueSchema } from "@/lib/validators/queue";

const isJoinRateLimited = createRateLimiter(10, 60_000);

export async function POST(request: Request) {
  if (isJoinRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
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

  const parsed = joinQueueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  const { slug, name, existingToken } = parsed.data;
  const admin = createAdminClient();

  const { data: shop, error: shopError } = await admin
    .from("shops")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (shopError) {
    return NextResponse.json(
      { error: "Could not look up the queue. Please try again." },
      { status: 500 }
    );
  }

  if (!shop) {
    return NextResponse.json({ error: "Queue not found." }, { status: 404 });
  }

  // Reuse an existing active ticket for this shop instead of creating a duplicate.
  if (existingToken) {
    const { data: activeTicket } = await admin
      .from("tickets")
      .select("token")
      .eq("shop_id", shop.id)
      .eq("token", existingToken)
      .in("status", ["waiting", "called"])
      .maybeSingle();

    if (activeTicket) {
      return NextResponse.json({ token: activeTicket.token }, { status: 200 });
    }
  }

  const token = crypto.randomBytes(24).toString("base64url");

  const { error: joinError } = await admin.rpc("join_queue", {
    p_shop_id: shop.id,
    p_name: name,
    p_token: token,
  });

  if (joinError) {
    const msg = joinError.message || "";
    if (msg.includes("Queue is currently closed")) {
      return NextResponse.json(
        { error: "This queue is currently closed." },
        { status: 409 }
      );
    }
    if (msg.includes("Queue is full")) {
      return NextResponse.json(
        { error: "This queue is full right now. Please try again later." },
        { status: 409 }
      );
    }
    if (msg.includes("Shop not found")) {
      return NextResponse.json({ error: "Queue not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Could not join the queue. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ token }, { status: 201 });
}
