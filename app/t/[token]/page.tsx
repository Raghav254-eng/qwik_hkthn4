"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

type TicketStatus = "waiting" | "called" | "done" | "skipped" | "left";

type TicketData = {
  shopName: string;
  number: number;
  status: TicketStatus;
  position: number;
  peopleAhead: number;
  estimatedWaitMinutes: number;
  isShopOpen: boolean;
};

const TERMINAL_STATUSES: TicketStatus[] = ["done", "skipped", "left"];

function findAndClearStoredSlug(token: string, shouldClear: boolean): string | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("queue-token-") && localStorage.getItem(key) === token) {
        const slug = key.slice("queue-token-".length);
        if (shouldClear) {
          localStorage.removeItem(key);
        }
        return slug;
      }
    }
  } catch {
    // Ignore localStorage errors.
  }
  return null;
}

function TicketStatusContent() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFoundError, setNotFoundError] = useState(false);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [shopSlug, setShopSlug] = useState<string | null>(null);

  const fetchTicket = useCallback(async () => {
    if (!token) return;

    try {
      const res = await fetch(`/api/ticket/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });

      if (res.status === 404) {
        const slug = findAndClearStoredSlug(token, true);
        if (slug) {
          setShopSlug(slug);
        }
        setNotFoundError(true);
        setError(null);
        setLoading(false);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError("Reconnecting...");
        setLoading(false);
        return;
      }

      setTicket(data as TicketData);
      setError(null);
      setNotFoundError(false);
      setLoading(false);

      const isTerminal = TERMINAL_STATUSES.includes(data.status);
      const slug = findAndClearStoredSlug(token, isTerminal);
      if (slug) {
        setShopSlug(slug);
      }
    } catch {
      setError("Reconnecting...");
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    // Read slug on mount so we still know where to link if the user leaves.
    const slug = findAndClearStoredSlug(token, false);
    if (slug) {
      setShopSlug(slug);
    }

    fetchTicket();
  }, [fetchTicket, token]);

  useEffect(() => {
    if (notFoundError) return;
    if (ticket && TERMINAL_STATUSES.includes(ticket.status)) return;

    const interval = setInterval(() => {
      fetchTicket();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchTicket, notFoundError, ticket]);

  async function handleLeaveQueue() {
    if (leaving) return;
    setLeaving(true);
    setLeaveError(null);

    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLeaveError(data.error || "Could not leave the queue.");
        setLeaving(false);
        return;
      }

      const slug = findAndClearStoredSlug(token, true);
      if (slug) {
        setShopSlug(slug);
      }

      setTicket((prev) =>
        prev
          ? { ...prev, status: "left", position: 0, peopleAhead: 0, estimatedWaitMinutes: 0 }
          : prev
      );
      setConfirmingLeave(false);
      setLeaving(false);
    } catch {
      setLeaveError("Network error. Please try again.");
      setLeaving(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
        <div className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm animate-pulse">
          <div className="h-5 w-1/2 rounded bg-zinc-200" />
          <div className="mx-auto h-20 w-32 rounded-xl bg-zinc-200" />
          <div className="h-20 rounded-xl bg-zinc-100" />
          <div className="h-11 rounded-xl bg-zinc-200" />
        </div>
      </main>
    );
  }

  if (notFoundError) {
    const fallbackHref = shopSlug ? `/q/${shopSlug}` : "/";
    const fallbackLabel = shopSlug ? "Back to join page" : "Back to home";

    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-zinc-900">Ticket not found</h1>
          <p className="mt-2 text-sm text-zinc-600">
            This ticket link is invalid or no longer exists.
          </p>
          <Link
            href={fallbackHref}
            className="mt-5 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            {fallbackLabel}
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
          <button
            type="button"
            onClick={fetchTicket}
            className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Retry now
          </button>
        </div>
      </main>
    );
  }

  const isCalled = ticket.status === "called";
  const joinHref = shopSlug ? `/q/${shopSlug}` : "/";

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
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-zinc-600">{ticket.shopName}</p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
            Your token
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
                  {ticket.estimatedWaitMinutes} min
                </p>
              </div>
            </div>

            <div className="mt-4 text-center">
              <span className="inline-block rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-700">
                Status: Waiting
              </span>
            </div>

            <div className="mt-6">
              {leaveError && (
                <p
                  role="alert"
                  className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs text-red-700"
                >
                  {leaveError}
                </p>
              )}

              {confirmingLeave ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center">
                  <p className="text-sm font-medium text-red-900">
                    Are you sure you want to leave the queue?
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={leaving}
                      onClick={handleLeaveQueue}
                      className="min-h-[44px] flex-1 rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {leaving ? "Leaving..." : "Yes, leave"}
                    </button>
                    <button
                      type="button"
                      disabled={leaving}
                      onClick={() => setConfirmingLeave(false)}
                      className="min-h-[44px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingLeave(true)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  Leave queue
                </button>
              )}
            </div>
          </>
        )}

        {ticket.status === "called" && (
          <div className="mt-6 rounded-2xl bg-emerald-600 p-6 text-center text-white shadow-md">
            <p className="text-3xl font-black tracking-tight">
              It&apos;s your turn!
            </p>
            <p className="mt-2 text-base font-medium text-emerald-50">
              Please head to the counter now.
            </p>
          </div>
        )}

        {ticket.status === "done" && (
          <div className="mt-6 rounded-2xl bg-zinc-100 p-5 text-center">
            <p className="text-lg font-bold text-zinc-900">Thank you</p>
            <p className="mt-1 text-sm text-zinc-600">
              Your visit is complete.
            </p>
          </div>
        )}

        {ticket.status === "skipped" && (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center">
            <p className="text-base font-semibold text-amber-950">
              You were skipped. Please speak to the staff.
            </p>
          </div>
        )}

        {ticket.status === "left" && (
          <div className="mt-6 rounded-2xl bg-zinc-100 p-5 text-center">
            <p className="text-lg font-bold text-zinc-900">
              You left the queue
            </p>
            <Link
              href={joinHref}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Back to join page
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

export default function TicketPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <p className="text-sm text-zinc-500">Loading your ticket...</p>
          </div>
        </main>
      }
    >
      <TicketStatusContent />
    </Suspense>
  );
}
