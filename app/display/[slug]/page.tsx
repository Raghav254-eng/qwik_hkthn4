"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

type DisplayData = {
  shopName: string;
  isOpen: boolean;
  nowServing: number | null;
  next: number[];
  waitingCount: number;
  newPersonWaitLabel: string;
};

function DisplayBoardContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [data, setData] = useState<DisplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [muted, setMuted] = useState(false);

  const prevNowServingRef = useRef<number | null>(null);
  const hasLoadedRef = useRef(false);
  const voiceEnabledRef = useRef(false);
  const mutedRef = useRef(false);
  const englishVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  const announceToken = useCallback((tokenNumber: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        `Token ${tokenNumber}, please proceed.`
      );
      utterance.lang = "en-IN";
      if (englishVoiceRef.current) {
        utterance.voice = englishVoiceRef.current;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech errors on unsupported browsers.
    }
  }, []);

  const fetchDisplay = useCallback(async () => {
    if (!slug) return;

    try {
      const res = await fetch(`/api/display/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });

      if (res.status === 404) {
        setNotFound(true);
        setReconnecting(false);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setReconnecting(true);
        setLoading(false);
        return;
      }

      const nextData = (await res.json()) as DisplayData;

      if (
        hasLoadedRef.current &&
        nextData.nowServing !== null &&
        nextData.nowServing !== prevNowServingRef.current
      ) {
        setHighlight(true);
        setTimeout(() => setHighlight(false), 1600);
        if (voiceEnabledRef.current && !mutedRef.current) {
          announceToken(nextData.nowServing);
        }
      }

      prevNowServingRef.current = nextData.nowServing;
      hasLoadedRef.current = true;

      setData(nextData);
      setNotFound(false);
      setReconnecting(false);
      setLoading(false);
    } catch {
      setReconnecting(true);
      setLoading(false);
    }
  }, [announceToken, slug]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchDisplay();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchDisplay]);

  useEffect(() => {
    if (notFound) return;

    const interval = setInterval(() => {
      fetchDisplay();
    }, 4000);

    return () => clearInterval(interval);
  }, [fetchDisplay, notFound]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    function handleMouseMove() {
      setCursorHidden(false);
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setCursorHidden(true), 3000);
    }

    handleMouseMove();
    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" && "speechSynthesis" in window;
    const id = setTimeout(() => {
      setSpeechSupported(supported);
    }, 0);

    if (!supported) {
      return () => clearTimeout(id);
    }

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      englishVoiceRef.current =
        voices.find((v) => v.lang.toLowerCase() === "en-in") ||
        voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
        null;
    };

    pickVoice();
    window.speechSynthesis.addEventListener("voiceschanged", pickVoice);
    return () => {
      clearTimeout(id);
      window.speechSynthesis.removeEventListener("voiceschanged", pickVoice);
      window.speechSynthesis.cancel();
    };
  }, []);

  function handleEnableVoice() {
    if (!speechSupported) return;
    voiceEnabledRef.current = true;
    mutedRef.current = false;
    setVoiceEnabled(true);
    setMuted(false);

    try {
      window.speechSynthesis.cancel();
      const unlock = new SpeechSynthesisUtterance("");
      unlock.volume = 0;
      window.speechSynthesis.speak(unlock);
    } catch {
      // Ignore unlock errors.
    }
  }

  function handleToggleMute() {
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    if (nextMuted && speechSupported) {
      window.speechSynthesis.cancel();
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-white">
        <p className="text-xl text-zinc-400">Loading display board...</p>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-center text-white">
        <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
          <h1 className="text-2xl font-bold">Display board not found</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Check the shop link and try again.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-center text-white">
        <div>
          <p className="text-2xl font-bold text-amber-400">Reconnecting...</p>
          <p className="mt-2 text-sm text-zinc-400">
            Trying to reach the server.
          </p>
        </div>
      </main>
    );
  }

  const summaryLine =
    data.waitingCount === 0
      ? "0 waiting"
      : data.newPersonWaitLabel === "Next up"
        ? `${data.waitingCount} waiting — Next up`
        : `${data.waitingCount} waiting, about ${data.newPersonWaitLabel}`;

  return (
    <main
      className={`flex min-h-screen flex-col justify-between bg-zinc-950 px-6 py-8 text-white sm:px-12 sm:py-10 ${
        cursorHidden ? "cursor-none" : ""
      }`}
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
          {data.shopName}
        </h1>
        <div className="flex items-center gap-3">
          {reconnecting && (
            <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
              Reconnecting...
            </span>
          )}
          <span
            className={`rounded-full px-4 py-1.5 text-sm font-bold uppercase tracking-wide ${
              data.isOpen
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-zinc-800 text-zinc-300"
            }`}
          >
            {data.isOpen ? "Open" : "Closed"}
          </span>
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {!speechSupported ? (
          <p className="text-xs text-zinc-400">
            Voice is not supported in this browser
          </p>
        ) : !voiceEnabled ? (
          <button
            type="button"
            onClick={handleEnableVoice}
            className="min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2.5 text-base font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            Enable voice
          </button>
        ) : (
          <>
            <span className="rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300">
              {muted ? "Voice muted" : "Voice on"}
            </span>
            <button
              type="button"
              onClick={handleToggleMute}
              className="min-h-[44px] rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              {muted ? "Unmute" : "Mute"}
            </button>
            <button
              type="button"
              disabled={data.nowServing === null}
              onClick={() => {
                if (data.nowServing !== null) {
                  announceToken(data.nowServing);
                }
              }}
              className="min-h-[44px] rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-40"
            >
              Repeat announcement
            </button>
          </>
        )}
      </div>

      <section
        className={`my-8 flex flex-col items-center justify-center rounded-3xl border px-6 py-12 text-center transition-all duration-500 sm:py-16 ${
          highlight
            ? "scale-[1.02] border-emerald-400 bg-emerald-950/50 ring-4 ring-emerald-400/50"
            : "border-zinc-800 bg-zinc-900"
        }`}
      >
        <p className="text-lg font-bold uppercase tracking-[0.25em] text-zinc-400 sm:text-2xl">
          NOW SERVING
        </p>
        <p className="mt-4 text-8xl font-black tracking-tight text-white sm:text-9xl">
          {data.nowServing !== null ? `#${data.nowServing}` : "—"}
        </p>
      </section>

      <footer className="space-y-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-zinc-400">
            NEXT
          </p>
          {data.next.length === 0 ? (
            <p className="mt-3 text-xl font-medium text-zinc-400">
              No one waiting
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3 sm:gap-4">
              {data.next.map((num) => (
                <span
                  key={num}
                  className="inline-flex min-w-[84px] items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 px-5 py-3 text-3xl font-extrabold text-white sm:text-4xl"
                >
                  #{num}
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="text-center text-base font-medium text-zinc-400 sm:text-lg">
          {summaryLine}
        </p>
      </footer>
    </main>
  );
}

export default function DisplayPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-white">
          <p className="text-xl text-zinc-400">Loading display board...</p>
        </main>
      }
    >
      <DisplayBoardContent />
    </Suspense>
  );
}
