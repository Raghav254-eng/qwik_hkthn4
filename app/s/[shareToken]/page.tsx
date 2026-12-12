"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

type ShareStatus = "waiting" | "called" | "done" | "skipped" | "left";

type ShareTicketData = {
  shopName: string;
  number: number;
  status: ShareStatus;
  position: number;
  peopleAhead: number;
  estimatedWaitLabel: string;
  isShopOpen: boolean;
};

const TERMINAL_STATUSES: ShareStatus[] = ["done", "skipped", "left"];

function ShareTicketContent() {
  const params = useParams<{ shareToken: string }>();
  const shareToken = params.shareToken;

  const [ticket, setTicket] = useState<ShareTicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSharedTicket = useCallback(async () => {
    if (!shareToken) return;

    try {
      const res = await fetch(
        `/api/share/${encodeURIComponent(shareToken)}`,
        { cache: "no-store" }
      );

      if (res.status === 404) {
        setNotFound(true);
        setError(null);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setError("Reconnecting...");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as ShareTicketData;
      setTicket(data);
      setNotFound(false);
      setError(null);
      setLoading(false);
    } catch {
      setError("Reconnecting...");
      setLoading(false);
    }
  }, [shareToken]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchSharedTicket();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchSharedTicket]);

  useEffect(() => {
    if (notFound) return;
    if (ticket && TERMINAL_STATUSES.includes(ticket.status)) return;

    const interval = setInterval(() => {
      fetchSharedTicket();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchSharedTicket, notFound, ticket]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
        <div className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm animate-pulse">
          <div className="h-5 w-3/4 rounded bg-zinc-200" />
          <div className="mx-auto h-20 w-32 rounded-xl bg-zinc-200" />
          <div className="h-20 rounded-xl bg-zinc-100" />
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-zinc-900">Ticket not found</h1>
          <p className="mt-2 text-sm text-zinc-600">
            This shared tracking link is invalid or no longer exists.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  if (!ticket) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
        <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-zinc-900">
            Reconnecting...
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Having trouble reaching the server. Retrying automatically.
          </p>
        </div>
      </main>
    );
  }

  const isCalled = ticket.status === "called";

  return (
    <main
      className={`flex min-h-screen items-center justify-center px-4 py-8 transition-colors ${
        isCalled ? "bg-emerald-500" : "bg-zinc-50"
      }`}
    >
      <div
        className={`w-full max-w-sm rounded-2xl p-6 shadow-sm ${
          isCalled
            ? "border-2 border-white bg-white text-zinc-900 shadow-lg"
            : "border border-zinc-200 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-base font-bold text-zinc-900">
            Following ticket #{ticket.number} at {ticket.shopName}
          </h1>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              ticket.isShopOpen
                ? "bg-emerald-100 text-emerald-800"
                : "bg-zinc-200 text-zinc-700"
            }`}
          >
            {ticket.isShopOpen ? "Open" : "Closed"}
          </span>
        </div>

        <div className="mt-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
            Ticket number
          </p>
          <p className="mt-1 text-7xl font-black tracking-tight text-zinc-900">
            #{ticket.number}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800"
          >
            {error}
          </div>
        )}

        {ticket.status === "waiting" && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 text-center">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  Position
                </p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {ticket.position}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  Est. wait
                </p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {ticket.estimatedWaitLabel}
                </p>
              </div>
            </div>

            <div className="mt-4 text-center">
              <span className="inline-block rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-700">
                Status: Waiting
              </span>
            </div>
          </>
        )}

        {ticket.status === "called" && (
          <div className="mt-6 rounded-2xl bg-emerald-600 p-6 text-center text-white shadow-md">
            <p className="text-3xl font-black tracking-tight">
              It&apos;s their turn!
            </p>
            <p className="mt-2 text-base font-medium text-emerald-50">
              Ticket #{ticket.number} has been called.
            </p>
          </div>
        )}

        {ticket.status === "done" && (
          <div className="mt-6 rounded-2xl bg-zinc-100 p-5 text-center">
            <p className="text-lg font-bold text-zinc-900">Done</p>
            <p className="mt-1 text-sm text-zinc-600">
              This visit is complete.
            </p>
          </div>
        )}

        {ticket.status === "skipped" && (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center">
            <p className="text-base font-semibold text-amber-950">
              This ticket was skipped.
            </p>
          </div>
        )}

        {ticket.status === "left" && (
          <div className="mt-6 rounded-2xl bg-zinc-100 p-5 text-center">
            <p className="text-lg font-bold text-zinc-900">Left the queue</p>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-zinc-500">
          Read-only live view
        </p>
      </div>
    </main>
  );
}

export default function ShareTicketPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
          <div className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm animate-pulse">
            <div className="h-5 w-3/4 rounded bg-zinc-200" />
            <div className="mx-auto h-20 w-32 rounded-xl bg-zinc-200" />
            <div className="h-20 rounded-xl bg-zinc-100" />
          </div>
        </main>
      }
    >
      <ShareTicketContent />
    </Suspense>
  );
}
