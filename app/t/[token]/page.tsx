"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  formatCountdown,
  getRemainingNoShowSeconds,
  NO_SHOW_SECONDS,
} from "@/lib/queue/constants";

type TicketStatus = "waiting" | "called" | "done" | "skipped" | "left";

type TicketData = {
  shopName: string;
  number: number;
  status: TicketStatus;
  isPriority: boolean;
  position: number;
  peopleAhead: number;
  estimatedWaitLabel: string;
  isShopOpen: boolean;
  shareToken?: string;
  hasRated?: boolean;
  calledAt?: string | null;
  serverNow?: string;
  skippedReason?: string | null;
};

const TERMINAL_STATUSES: TicketStatus[] = ["done", "skipped", "left"];
const ALERTS_STORAGE_KEY = "qwik-alerts-enabled";

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  return window.AudioContext || win.webkitAudioContext || null;
}

function playBeeps(ctx: AudioContext | null, count: number, frequency: number) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const start = now + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.22);
    }
  } catch {
    // Ignore audio playback errors on unsupported browsers.
  }
}

function triggerVibration(pattern: number | number[]) {
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors.
  }
}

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
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [turnFlash, setTurnFlash] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(NO_SHOW_SECONDS);
  const [origin, setOrigin] = useState("");
  const [copiedShare, setCopiedShare] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingError, setRatingError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const almostUpFiredRef = useRef(false);
  const yourTurnFiredRef = useRef(false);
  const defaultTitleRef = useRef("Qwik — Live Digital Queue");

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
    defaultTitleRef.current = document.title;
    const id = setTimeout(() => {
      setOrigin(window.location.origin);
      try {
        if (localStorage.getItem(ALERTS_STORAGE_KEY) === "true") {
          setAlertsEnabled(true);
        }
      } catch {
        // Ignore localStorage errors.
      }

      // Read slug on mount so we still know where to link if the user leaves.
      const slug = findAndClearStoredSlug(token, false);
      if (slug) {
        setShopSlug(slug);
      }

      void fetchTicket();
    }, 0);

    return () => {
      clearTimeout(id);
      document.title = defaultTitleRef.current;
    };
  }, [fetchTicket, token]);

  useEffect(() => {
    if (!ticket) return;

    const isAlmostUp =
      ticket.status === "waiting" && ticket.peopleAhead <= 1;
    const isYourTurn = ticket.status === "called";

    if (isYourTurn) {
      document.title = `(YOUR TURN) ${ticket.shopName}`;
      if (!yourTurnFiredRef.current) {
        yourTurnFiredRef.current = true;
        if (alertsEnabled) {
          if (!audioCtxRef.current) {
            const Ctor = getAudioContextConstructor();
            if (Ctor) {
              try {
                audioCtxRef.current = new Ctor();
              } catch {
                // Ignore unsupported AudioContext.
              }
            }
          }
          playBeeps(audioCtxRef.current, 3, 880);
        }
        triggerVibration([300, 150, 300, 150, 300]);
        setTurnFlash(true);
        const timer = setTimeout(() => setTurnFlash(false), 3000);
        return () => clearTimeout(timer);
      }
      return;
    }

    yourTurnFiredRef.current = false;

    if (isAlmostUp) {
      document.title = `(Almost up) ${ticket.shopName}`;
      if (!almostUpFiredRef.current) {
        almostUpFiredRef.current = true;
        if (alertsEnabled) {
          if (!audioCtxRef.current) {
            const Ctor = getAudioContextConstructor();
            if (Ctor) {
              try {
                audioCtxRef.current = new Ctor();
              } catch {
                // Ignore unsupported AudioContext.
              }
            }
          }
          playBeeps(audioCtxRef.current, 1, 660);
        }
        triggerVibration(200);
      }
      return;
    }

    if (ticket.status === "waiting" && ticket.peopleAhead > 1) {
      almostUpFiredRef.current = false;
    }

    document.title = defaultTitleRef.current;
  }, [ticket, alertsEnabled]);

  useEffect(() => {
    if (
      ticket?.status !== "called" ||
      !ticket.calledAt ||
      !ticket.serverNow
    ) {
      return;
    }

    const calledAt = ticket.calledAt;
    const clockOffsetMs = new Date(ticket.serverNow).getTime() - Date.now();

    const update = () => {
      setRemainingSeconds(
        getRemainingNoShowSeconds(calledAt, clockOffsetMs)
      );
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [ticket?.status, ticket?.calledAt, ticket?.serverNow]);

  function handleEnableAlerts() {
    const Ctor = getAudioContextConstructor();
    if (Ctor) {
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new Ctor();
        }
        playBeeps(audioCtxRef.current, 1, 520);
      } catch {
        // Ignore AudioContext errors.
      }
    }
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, "true");
    } catch {
      // Ignore localStorage errors.
    }
    setAlertsEnabled(true);
  }

  async function handleCopyShareLink(url: string) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Ignore clipboard errors on unsupported browsers.
    }
  }

  async function handleSubmitRating(rating: number) {
    if (submittingRating) return;
    setSubmittingRating(true);
    setRatingError(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, rating }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRatingError(data.error || "Could not save your rating.");
        setSubmittingRating(false);
        return;
      }

      setTicket((prev) => (prev ? { ...prev, hasRated: true } : prev));
      setSubmittingRating(false);
    } catch {
      setRatingError("Network error. Please try again.");
      setSubmittingRating(false);
    }
  }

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
          ? { ...prev, status: "left", position: 0, peopleAhead: 0, estimatedWaitLabel: "" }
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
  const isAlmostUp = ticket.status === "waiting" && ticket.peopleAhead <= 1;
  const joinHref = shopSlug ? `/q/${shopSlug}` : "/";
  const shareUrl =
    origin && ticket.shareToken ? `${origin}/s/${ticket.shareToken}` : "";
  const whatsappUrl = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Follow my place in the queue at ${ticket.shopName}: ${shareUrl}`
      )}`
    : "#";

  return (
    <main
      className={`relative flex min-h-screen items-center justify-center px-4 py-8 transition-colors ${
        isCalled ? "bg-emerald-500" : "bg-zinc-50"
      }`}
    >
      {turnFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 animate-pulse bg-white/35"
        />
      )}
      <div
        className={`relative z-20 w-full max-w-sm rounded-2xl p-6 shadow-sm ${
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
          {ticket.isPriority && (
            <span className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-900">
              Priority
            </span>
          )}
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
            {isAlmostUp && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-950"
              >
                You&apos;re almost up. Please stay near the counter.
              </div>
            )}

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

            <div className="mt-4 space-y-2 text-center">
              <button
                type="button"
                onClick={handleEnableAlerts}
                className={`min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  alertsEnabled
                    ? "border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {alertsEnabled ? "Alerts enabled (tap to test sound)" : "Enable alerts"}
              </button>
              <p className="text-xs text-zinc-600">
                Vibration is not supported on iPhone; use sound and keep the
                screen on.
              </p>
            </div>

            {shareUrl && (
              <div className="mt-4 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  Share read-only link
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    Share on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(shareUrl)}
                    className="min-h-[44px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-100"
                  >
                    {copiedShare ? "Copied" : "Copy link"}
                  </button>
                </div>
              </div>
            )}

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
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-emerald-600 p-6 text-center text-white shadow-md">
              <p className="text-3xl font-black tracking-tight">
                It&apos;s your turn!
              </p>
              <p className="mt-2 text-base font-medium text-emerald-50">
                Please head to the counter now.
              </p>
            </div>

            {ticket.calledAt && (
              <div
                className={`rounded-xl border px-4 py-3 text-center text-sm font-semibold ${
                  remainingSeconds < 30
                    ? "border-red-300 bg-red-50 text-red-700"
                    : "border-zinc-200 bg-zinc-50 text-zinc-800"
                }`}
              >
                {remainingSeconds > 0
                  ? `Please reach the counter in ${formatCountdown(remainingSeconds)}`
                  : "Please hurry to the counter"}
              </div>
            )}
          </div>
        )}

        {ticket.status === "done" && (
          <div className="mt-6 rounded-2xl bg-zinc-100 p-5 text-center">
            {ticket.hasRated ? (
              <p className="text-lg font-bold text-zinc-900">Thank you!</p>
            ) : (
              <>
                <p className="text-base font-bold text-zinc-900">
                  How was your visit?
                </p>
                {ratingError && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-medium text-red-600"
                  >
                    {ratingError}
                  </p>
                )}
                <div className="mt-4 flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={submittingRating}
                      onClick={() => handleSubmitRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="flex h-12 w-12 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white text-2xl text-amber-500 transition-colors hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                    >
                      ★
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {ticket.status === "skipped" && (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center">
            <p className="text-base font-semibold text-amber-950">
              {ticket.skippedReason === "no_show"
                ? "You missed your turn. Please speak to the staff to rejoin."
                : "You were skipped. Please speak to the staff."}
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
