"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  callNextAction,
  markDoneAction,
  skipTicketAction,
} from "@/app/dashboard/actions";

export type QueueTicketItem = {
  id: string;
  number: number;
  customer_name: string;
  joinedLabel: string;
};

export default function OwnerQueueControls({
  shopId,
  averageServiceMinutes,
  calledTicket,
  waitingTickets,
}: {
  shopId: string;
  averageServiceMinutes: number;
  calledTicket: { id: string; number: number; customer_name: string } | null;
  waitingTickets: QueueTicketItem[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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

      <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          Now serving
        </p>

        {calledTicket ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-3xl font-extrabold text-zinc-900">
                #{calledTicket.number}
              </p>
              <p className="text-base font-medium text-zinc-700">
                {calledTicket.customer_name}
              </p>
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
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-zinc-900">
                    #{ticket.number} — {ticket.customer_name}
                  </p>
                  <p className="text-xs text-zinc-600">
                    Joined {ticket.joinedLabel}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    runAction(() => skipTicketAction(shopId, ticket.id))
                  }
                  className="min-h-[44px] shrink-0 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-50"
                >
                  Skip
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
