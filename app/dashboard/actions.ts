"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getShopWaitEstimate, getTicketStatusByColumn } from "@/lib/queue";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { walkInNameSchema } from "@/lib/validators/queue";
import {
  createShopSchema,
  shopActionSchema,
  ticketActionSchema,
  togglePrioritySchema,
  toggleShopSchema,
} from "@/lib/validators/shop";

export type ShopActionState = {
  error?: string;
  message?: string;
};

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "shop";
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function createShopAction(
  formData: FormData
): Promise<ShopActionState> {
  const parsed = createShopSchema.safeParse({
    name: formData.get("name"),
    default_service_minutes: formData.get("default_service_minutes"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid shop details." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // One shop per owner is enough; skip creating a duplicate if one already exists.
  const { data: existingShop, error: checkError } = await supabase
    .from("shops")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (checkError) {
    return { error: "Could not verify your shop. Please try again." };
  }

  if (existingShop) {
    revalidatePath("/dashboard");
    return {};
  }

  const baseSlug = slugifyName(parsed.data.name);

  // Try base slug first; if taken, append a short random suffix.
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${randomSuffix()}`;

    const { error } = await supabase.from("shops").insert({
      owner_id: user.id,
      name: parsed.data.name,
      slug,
      default_service_minutes: parsed.data.default_service_minutes,
    });

    if (!error) {
      revalidatePath("/dashboard");
      return {};
    }

    // 23505 = unique_violation (slug already exists)
    if (error.code !== "23505") {
      return { error: error.message || "Could not create shop." };
    }
  }

  return { error: "Could not generate a unique link. Please try again." };
}

export async function toggleShopOpenAction(
  shopId: string,
  nextIsOpen: boolean
): Promise<ShopActionState> {
  const parsed = toggleShopSchema.safeParse({ shopId, isOpen: nextIsOpen });
  if (!parsed.success) {
    return { error: "Invalid request." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase
    .from("shops")
    .update({ is_open: parsed.data.isOpen })
    .eq("id", parsed.data.shopId)
    .eq("owner_id", user.id);

  if (error) {
    return { error: "Could not update queue status. Please try again." };
  }

  revalidatePath("/dashboard");
  return {};
}

async function requireOwnedShop(shopId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shop, error } = await supabase
    .from("shops")
    .select("id")
    .eq("id", shopId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error || !shop) {
    return null;
  }

  return { supabase, shopId: shop.id };
}

export async function callNextAction(shopId: string): Promise<ShopActionState> {
  const parsed = shopActionSchema.safeParse({ shopId });
  if (!parsed.success) {
    return { error: "Invalid shop ID." };
  }

  const owned = await requireOwnedShop(parsed.data.shopId);
  if (!owned) {
    return { error: "You do not have permission to manage this queue." };
  }

  // call_next is restricted to service_role; ownership was verified above.
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("call_next", {
    p_shop_id: owned.shopId,
  });

  if (error) {
    return { error: "Could not call next customer. Please try again." };
  }

  revalidatePath("/dashboard");

  if (!data || data.length === 0) {
    return { message: "No one is waiting in the queue." };
  }

  return {};
}

export async function markDoneAction(
  shopId: string,
  ticketId: string
): Promise<ShopActionState> {
  const parsed = ticketActionSchema.safeParse({ shopId, ticketId });
  if (!parsed.success) {
    return { error: "Invalid request." };
  }

  const owned = await requireOwnedShop(parsed.data.shopId);
  if (!owned) {
    return { error: "You do not have permission to manage this queue." };
  }

  const { error } = await owned.supabase
    .from("tickets")
    .update({ status: "done", done_at: new Date().toISOString() })
    .eq("id", parsed.data.ticketId)
    .eq("shop_id", owned.shopId)
    .eq("status", "called");

  if (error) {
    return { error: "Could not mark ticket as done. Please try again." };
  }

  revalidatePath("/dashboard");
  return {};
}

export async function skipTicketAction(
  shopId: string,
  ticketId: string
): Promise<ShopActionState> {
  const parsed = ticketActionSchema.safeParse({ shopId, ticketId });
  if (!parsed.success) {
    return { error: "Invalid request." };
  }

  const owned = await requireOwnedShop(parsed.data.shopId);
  if (!owned) {
    return { error: "You do not have permission to manage this queue." };
  }

  const { error } = await owned.supabase
    .from("tickets")
    .update({ status: "skipped" })
    .eq("id", parsed.data.ticketId)
    .eq("shop_id", owned.shopId)
    .eq("status", "waiting");

  if (error) {
    return { error: "Could not skip ticket. Please try again." };
  }

  revalidatePath("/dashboard");
  return {};
}

export async function togglePriority(
  shopId: string,
  ticketId: string,
  isPriority: boolean
): Promise<ShopActionState> {
  const parsed = togglePrioritySchema.safeParse({
    shopId,
    ticketId,
    isPriority,
  });
  if (!parsed.success) {
    return { error: "Invalid request." };
  }

  const owned = await requireOwnedShop(parsed.data.shopId);
  if (!owned) {
    return { error: "You do not have permission to manage this queue." };
  }

  const { error } = await owned.supabase
    .from("tickets")
    .update({ is_priority: parsed.data.isPriority })
    .eq("id", parsed.data.ticketId)
    .eq("shop_id", owned.shopId)
    .eq("status", "waiting");

  if (error) {
    return { error: "Could not update priority. Please try again." };
  }

  revalidatePath("/dashboard");
  return {};
}

export async function noShowAndCallNext(
  shopId: string,
  ticketId: string
): Promise<ShopActionState> {
  const parsed = ticketActionSchema.safeParse({ shopId, ticketId });
  if (!parsed.success) {
    return { error: "Invalid request." };
  }

  const owned = await requireOwnedShop(parsed.data.shopId);
  if (!owned) {
    return { error: "You do not have permission to manage this queue." };
  }

  const { error: skipError } = await owned.supabase
    .from("tickets")
    .update({ status: "skipped", skipped_reason: "no_show" })
    .eq("id", parsed.data.ticketId)
    .eq("shop_id", owned.shopId)
    .eq("status", "called");

  if (skipError) {
    return { error: "Could not mark ticket as no-show. Please try again." };
  }

  const admin = createAdminClient();
  const { data, error: callError } = await admin.rpc("call_next", {
    p_shop_id: owned.shopId,
  });

  if (callError) {
    return { error: "Marked no-show, but could not call the next customer." };
  }

  revalidatePath("/dashboard");

  if (!data || data.length === 0) {
    return { message: "Marked no-show. No one else is waiting." };
  }

  return {};
}

export type WalkInResult = {
  error?: string;
  slip?: {
    number: number;
    name: string;
    token: string;
    shopName: string;
    peopleAhead: number;
    estimatedWaitMinutes: number;
  };
};

export async function addWalkIn(name: string): Promise<WalkInResult> {
  const parsed = walkInNameSchema.safeParse(name);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid name." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be logged in." };
  }

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("id, name, default_service_minutes")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (shopError || !shop) {
    return { error: "Could not find your shop." };
  }

  const token = crypto.randomBytes(24).toString("base64url");
  const admin = createAdminClient();

  const { data: createdTicket, error: joinError } = await admin.rpc(
    "join_queue",
    {
      p_shop_id: shop.id,
      p_name: parsed.data,
      p_token: token,
    }
  );

  if (joinError || !createdTicket) {
    const msg = joinError?.message || "";
    if (msg.includes("Queue is currently closed")) {
      return { error: "Reopen the queue to add walk-ins" };
    }
    if (msg.includes("Queue is full")) {
      return { error: "The queue is full" };
    }
    return { error: "Could not add walk-in customer. Please try again." };
  }

  const statusResult = await getTicketStatusByColumn("token", token);
  const peopleAhead = statusResult.ok ? statusResult.data.peopleAhead : 0;
  const waitEstimate = await getShopWaitEstimate(
    shop.id,
    peopleAhead,
    shop.default_service_minutes
  );
  const estimatedWaitMinutes =
    peopleAhead <= 0 ? 0 : Math.ceil(peopleAhead * waitEstimate.avgMinutes);

  revalidatePath("/dashboard");

  return {
    slip: {
      number: createdTicket.number,
      name: parsed.data,
      token,
      shopName: shop.name,
      peopleAhead,
      estimatedWaitMinutes,
    },
  };
}
