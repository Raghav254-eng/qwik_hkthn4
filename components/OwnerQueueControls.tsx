"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  formatCountdown,
  getRemainingNoShowSeconds,
  NO_SHOW_SECONDS,
} from "@/lib/queue/constants";
import {
  callNextAction,
  markDoneAction,
  noShowAndCallNext,
  skipTicketAction,
  togglePriority,
} from "@/app/dashboard/actions";

export type QueueTicketItem = {
  id: string;
  number: number;
  customer_name: string;
  is_priority: boolean;
  joinedLabel: string;
};

export default function OwnerQueueControls({
  shopId,
  averageServiceMinutes,
  averageRatingToday,
  ratingCountToday,
  calledTicket,
  serverNow,
  waitingTickets,
}: {
  shopId: string;
  averageServiceMinutes: number;
  averageRatingToday: number | null;
  ratingCountToday: number;
  calledTicket: {
    id: string;
    number: number;
    customer_name: string;
    called_at: string | null;
  } | null;
  serverNow: string;
  waitingTickets: QueueTicketItem[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [remainingSeconds, setRemainingSeconds] = useState(NO_SHOW_SECONDS);

  useEffect(() => {
    if (!calledTicket?.called_at) return;

    const calledAt = calledTicket.called_at;
    const clockOffsetMs = new Date(serverNow).getTime() - Date.now();

    const update = () => {
      setRemainingSeconds(getRemainingNoShowSeconds(calledAt, clockOffsetMs));
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [calledTicket?.called_at, serverNow]);

  useEffect(() => {
    const interval = setInterval(() => {
      router.refresh();
    }, 5000);
    return () => clearInterval(interval);
  }, [router]);

  function runAction(
    action: () => Promise<{ error?: string; message?: string }>
  ) {
    if (isPending) return;
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await action();
      if (result?.error) {
        setError(result.error);
      } else if (result?.message) {
        setMessage(result.message);
      }
      router.refresh();
    });
  }

  const formattedAvg = Number.isInteger(averageServiceMinutes)
    ? `${averageServiceMinutes}`
    : averageServiceMinutes.toFixed(1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-zinc-700">
        <span>Avg service: {formattedAvg} min</span>
        <span>{waitingTickets.length} waiting</span>
      </div>

      {averageRatingToday !== null && ratingCountToday > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-950">
          Average rating today: {averageRatingToday.toFixed(1)} ★ (
          {ratingCountToday} {ratingCountToday === 1 ? "rating" : "ratings"})
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          {message}
        </div>
      )}

      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction(() => callNextAction(shopId))}
        className="min-h-[56px] w-full rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isPending ? "Updating..." : "Call next"}
      </button>

      <div
        className={`rounded-2xl border p-4 transition-colors ${
          calledTicket && calledTicket.called_at && remainingSeconds === 0
            ? "border-red-300 bg-red-50"
            : "border-zinc-200 bg-zinc-50"
        }`}
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          Now serving
        </p>

        {calledTicket ? (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-3xl font-extrabold text-zinc-900">
                  #{calledTicket.number}
                </p>
                <p className="text-base font-medium text-zinc-700">
                  {calledTicket.customer_name}
                </p>
                {calledTicket.called_at && (
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      remainingSeconds < 30
                        ? "text-red-700"
                        : "text-zinc-600"
                    }`}
                  >
                    {remainingSeconds > 0
                      ? `Wait timer: ${formatCountdown(remainingSeconds)}`
                      : "Timer expired (00:00)"}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  runAction(() => markDoneAction(shopId, calledTicket.id))
                }
                className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                Done
              </button>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                runAction(() => noShowAndCallNext(shopId, calledTicket.id))
              }
              className={`min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
                calledTicket.called_at && remainingSeconds === 0
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100"
              }`}
            >
              Mark no-show and call next
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-600">
            No one is currently being served.
          </p>
        )}
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          Waiting list
        </h3>

        {waitingTickets.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600">
            No one waiting
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
            {waitingTickets.map((ticket) => (
              <li
                key={ticket.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-base font-semibold text-zinc-900">
                      #{ticket.number} — {ticket.customer_name}
                    </p>
                    {ticket.is_priority && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                        Priority
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600">
                    Joined {ticket.joinedLabel}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        togglePriority(shopId, ticket.id, !ticket.is_priority)
                      )
                    }
                    className="min-h-[44px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {ticket.is_priority ? "Remove priority" : "Mark priority"}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() => skipTicketAction(shopId, ticket.id))
                    }
                    className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-50"
                  >
                    Skip
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
