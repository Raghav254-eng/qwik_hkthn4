export type AnalyticsTicketRow = {
  status: string;
  joined_at: string;
  called_at: string | null;
  done_at: string | null;
  rating?: number | null;
};

export type HourlyBucket = {
  hour: number;
  label: string;
  count: number;
  isBusiest: boolean;
};

export type DailyBucket = {
  dateKey: string;
  label: string;
  count: number;
};

export type QueueStats = {
  servedToday: number;
  waitingNow: number;
  skippedToday: number;
  avgWaitMinutes: number | null;
  avgServiceMinutes: number | null;
  avgRating: number | null;
  ratingCount: number;
  busiestHours: HourlyBucket[];
  last7Days: DailyBucket[];
};

const IST_TIME_ZONE = "Asia/Kolkata";

export function toIstDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function toIstHour(iso: string): number {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIME_ZONE,
    hour: "numeric",
    hour12: false,
  }).format(new Date(iso));
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return "12 AM";
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return "12 PM";
  return `${hour - 12} PM`;
}

export function getSevenDaysAgoIstIso(now: Date = new Date()): string {
  const todayKey = toIstDateKey(now);
  const todayMidnightIst = new Date(`${todayKey}T00:00:00+05:30`);
  const sixDaysAgo = new Date(todayMidnightIst.getTime() - 6 * 86_400_000);
  return sixDaysAgo.toISOString();
}

export function computeQueueStats(
  tickets: AnalyticsTicketRow[],
  now: Date = new Date()
): QueueStats {
  const todayKey = toIstDateKey(now);

  let servedToday = 0;
  let waitingNow = 0;
  let skippedToday = 0;

  const waitDurations: number[] = [];
  const serviceDurations: number[] = [];
  const ratings: number[] = [];
  const hourCounts = new Map<number, number>();
  const dayServedCounts = new Map<string, number>();

  for (const ticket of tickets) {
    const joinedKey = toIstDateKey(ticket.joined_at);

    if (ticket.status === "waiting") {
      waitingNow += 1;
    }

    if (ticket.status === "skipped" && joinedKey === todayKey) {
      skippedToday += 1;
    }

    if (ticket.status === "done") {
      const doneKey = toIstDateKey(ticket.done_at ?? ticket.joined_at);
      dayServedCounts.set(doneKey, (dayServedCounts.get(doneKey) ?? 0) + 1);

      if (doneKey === todayKey) {
        servedToday += 1;
        if (ticket.called_at && ticket.done_at) {
          const diffMin =
            (new Date(ticket.done_at).getTime() -
              new Date(ticket.called_at).getTime()) /
            60000;
          if (Number.isFinite(diffMin) && diffMin >= 0) {
            serviceDurations.push(diffMin);
          }
        }
      }
    }

    if (joinedKey === todayKey) {
      const hour = toIstHour(ticket.joined_at);
      hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);

      if (ticket.called_at) {
        const waitMin =
          (new Date(ticket.called_at).getTime() -
            new Date(ticket.joined_at).getTime()) /
          60000;
        if (Number.isFinite(waitMin) && waitMin >= 0) {
          waitDurations.push(waitMin);
        }
      }
    }

    if (typeof ticket.rating === "number" && Number.isFinite(ticket.rating)) {
      ratings.push(ticket.rating);
    }
  }

  const avgWaitMinutes =
    waitDurations.length > 0
      ? Math.round(
          (waitDurations.reduce((a, b) => a + b, 0) / waitDurations.length) * 10
        ) / 10
      : null;

  const avgServiceMinutes =
    serviceDurations.length > 0
      ? Math.round(
          (serviceDurations.reduce((a, b) => a + b, 0) /
            serviceDurations.length) *
            10
        ) / 10
      : null;

  const ratingCount = ratings.length;
  const avgRating =
    ratingCount > 0
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratingCount) * 10) /
        10
      : null;

  const sortedHours = Array.from(hourCounts.entries()).sort(
    ([a], [b]) => a - b
  );
  const maxHourCount = sortedHours.reduce(
    (max, [, count]) => Math.max(max, count),
    0
  );

  const busiestHours: HourlyBucket[] = sortedHours.map(([hour, count]) => ({
    hour,
    label: formatHourLabel(hour),
    count,
    isBusiest: maxHourCount > 0 && count === maxHourCount,
  }));

  const todayMidnightIst = new Date(`${todayKey}T00:00:00+05:30`);
  const last7Days: DailyBucket[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dayDate = new Date(todayMidnightIst.getTime() - offset * 86_400_000);
    const dateKey = toIstDateKey(dayDate);
    const label = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIME_ZONE,
      day: "numeric",
      month: "short",
    }).format(dayDate);

    last7Days.push({
      dateKey,
      label,
      count: dayServedCounts.get(dateKey) ?? 0,
    });
  }

  return {
    servedToday,
    waitingNow,
    skippedToday,
    avgWaitMinutes,
    avgServiceMinutes,
    avgRating,
    ratingCount,
    busiestHours,
    last7Days,
  };
}
