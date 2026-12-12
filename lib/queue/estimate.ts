/**
 * Examples:
 * 1. estimateWait(0, [8, 10, 12], 10)
 *    => { avgMinutes: 10.666666666666666, lowMinutes: 0, highMinutes: 0, label: "Next up" }
 *
 * 2. estimateWait(3, [10, 10], 10)
 *    => { avgMinutes: 10, lowMinutes: 25, highMinutes: 40, label: "25-40 min" }
 *
 * 3. estimateWait(1, [0.2, 120, 10], 12)
 *    => { avgMinutes: 12, lowMinutes: 10, highMinutes: 15, label: "10-15 min" }
 */

export type WaitEstimate = {
  avgMinutes: number;
  lowMinutes: number;
  highMinutes: number;
  label: string;
};

export type TicketTimingRow = {
  called_at: string | null;
  done_at: string | null;
};

function roundToNearest5(value: number): number {
  return Math.round(value / 5) * 5;
}

/**
 * Converts newest-first ticket rows into oldest-first service durations in minutes.
 */
export function toOldestFirstDurations(
  newestFirstTickets: TicketTimingRow[] | null | undefined
): number[] {
  if (!newestFirstTickets || newestFirstTickets.length === 0) {
    return [];
  }

  const durations: number[] = [];
  for (let i = newestFirstTickets.length - 1; i >= 0; i--) {
    const ticket = newestFirstTickets[i];
    if (!ticket.called_at || !ticket.done_at) continue;
    const diffMs =
      new Date(ticket.done_at).getTime() - new Date(ticket.called_at).getTime();
    if (Number.isFinite(diffMs)) {
      durations.push(diffMs / 60000);
    }
  }
  return durations;
}

/**
 * Computes a weighted average service time and wait-time range from recent
 * finished ticket durations (oldest first).
 */
export function estimateWait(
  peopleAhead: number,
  recentServiceMinutes: number[],
  defaultMinutes: number
): WaitEstimate {
  const valid = recentServiceMinutes.filter(
    (minutes) =>
      Number.isFinite(minutes) && minutes >= 0.5 && minutes <= 90
  );

  let rawAvg: number;
  if (valid.length < 2) {
    rawAvg = defaultMinutes;
  } else {
    let weightedSum = 0;
    let totalWeight = 0;
    for (let i = 0; i < valid.length; i++) {
      const weight = i + 1;
      weightedSum += valid[i] * weight;
      totalWeight += weight;
    }
    rawAvg = weightedSum / totalWeight;
  }

  const avgMinutes = Math.min(60, Math.max(1, rawAvg));

  if (peopleAhead <= 0) {
    return {
      avgMinutes,
      lowMinutes: 0,
      highMinutes: 0,
      label: "Next up",
    };
  }

  const lowMinutes = Math.max(
    5,
    roundToNearest5(peopleAhead * avgMinutes * 0.8)
  );
  const highMinutes = Math.max(
    lowMinutes + 5,
    roundToNearest5(peopleAhead * avgMinutes * 1.25)
  );

  return {
    avgMinutes,
    lowMinutes,
    highMinutes,
    label: `${lowMinutes}-${highMinutes} min`,
  };
}
