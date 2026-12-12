"use client";

import { useState, useTransition } from "react";
import { toggleShopOpenAction } from "@/app/dashboard/actions";

type Shop = {
  id: string;
  name: string;
  slug: string;
  default_service_minutes: number;
  is_open: boolean;
};

export default function ShopCard({
  shop,
  joinUrl,
  displayUrl,
}: {
  shop: Shop;
  joinUrl: string;
  displayUrl: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"join" | "display" | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    setError(null);
    startTransition(async () => {
      const result = await toggleShopOpenAction(shop.id, !shop.is_open);
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  async function handleCopy(url: string, key: "join" | "display") {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setError("Could not copy link. Please copy it manually.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-zinc-900">{shop.name}</h2>
          <p className="text-sm text-zinc-500">
            Default service time: {shop.default_service_minutes} min
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          disabled={isPending}
          aria-pressed={shop.is_open}
          className={`min-h-[44px] rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
            shop.is_open
              ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
              : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300"
          }`}
        >
          {isPending ? "Updating..." : shop.is_open ? "Open" : "Closed"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          Public join link
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={joinUrl}
            aria-label="Public join link"
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
          />
          <button
            type="button"
            onClick={() => handleCopy(joinUrl, "join")}
            className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {copiedKey === "join" ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          Waiting-room display board
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={displayUrl}
            aria-label="Display board link"
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
          />
          <button
            type="button"
            onClick={() => handleCopy(displayUrl, "display")}
            className="min-h-[44px] shrink-0 rounded-xl border border-zinc-300 bg-white px-5 py-2 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
          >
            {copiedKey === "display" ? "Copied!" : "Copy"}
          </button>
        </div>
        <a
          href={displayUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          Open display board
        </a>
      </div>
    </div>
  );
}
