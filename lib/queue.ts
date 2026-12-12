import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type FinishedTicketTiming = {
  called_at: string | null;
  done_at: string | null;
};

export function computeAverageServiceMinutes(
  finishedTickets: FinishedTicketTiming[] | null | undefined,
  defaultServiceMinutes: number
): number {
  if (!finishedTickets || finishedTickets.length === 0) {
    return defaultServiceMinutes;
  }

  const durations: number[] = [];
  for (const ticket of finishedTickets) {
    if (!ticket.called_at || !ticket.done_at) continue;
    const diffMs =
      new Date(ticket.done_at).getTime() - new Date(ticket.called_at).getTime();
    if (Number.isFinite(diffMs) && diffMs >= 0) {
      durations.push(diffMs / 60000);
    }
  }

  if (durations.length === 0) {
    return defaultServiceMinutes;
  }

  const average =
    durations.reduce((sum, minutes) => sum + minutes, 0) / durations.length;

  return Math.min(60, Math.max(1, average));
}

/**
 * Computes average service time in minutes from the last 10 finished tickets,
 * clamped to [1, 60], falling back to defaultServiceMinutes.
 */
export async function getAverageServiceMinutes(
  shopId: string,
  defaultServiceMinutes: number
): Promise<number> {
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
    return defaultServiceMinutes;
  }

  return computeAverageServiceMinutes(finishedTickets, defaultServiceMinutes);
}

export function estimateWaitMinutes(
  peopleAhead: number,
  averageServiceMinutes: number
): number {
  if (peopleAhead <= 0) return 0;
  return Math.ceil(peopleAhead * averageServiceMinutes);
}
