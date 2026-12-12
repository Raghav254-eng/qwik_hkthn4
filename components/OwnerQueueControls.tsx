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
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600">
        <span>Average service time: {formattedAvg} min</span>
        <span>{waitingTickets.length} waiting</span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          {message}
        </div>
      )}

      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction(() => callNextAction(shopId))}
        className="w-full rounded-xl bg-zinc-900 px-5 py-4 text-base font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
      >
        {isPending ? "Updating..." : "Call next"}
      </button>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Now serving
        </p>

        {calledTicket ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-2xl font-bold text-zinc-900">
                #{calledTicket.number}
              </p>
              <p className="text-sm font-medium text-zinc-700">
                {calledTicket.customer_name}
              </p>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                runAction(() => markDoneAction(shopId, calledTicket.id))
              }
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Done
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            No one is currently being served.
          </p>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Waiting list
        </h3>

        {waitingTickets.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">
            No one waiting
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
            {waitingTickets.map((ticket) => (
              <li
                key={ticket.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900">
                    #{ticket.number} — {ticket.customer_name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Joined {ticket.joinedLabel}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    runAction(() => skipTicketAction(shopId, ticket.id))
                  }
                  className="shrink-0 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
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
