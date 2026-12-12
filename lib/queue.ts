import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  estimateWait,
  toOldestFirstDurations,
  type WaitEstimate,
} from "@/lib/queue/estimate";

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
