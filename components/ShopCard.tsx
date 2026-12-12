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
}: {
  shop: Shop;
  joinUrl: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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
            onClick={handleCopy}
            className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
