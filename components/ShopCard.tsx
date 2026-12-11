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
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${
            shop.is_open
              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
              : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300"
          }`}
        >
          {isPending ? "Updating..." : shop.is_open ? "Open" : "Closed"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Public join link
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={joinUrl}
            aria-label="Public join link"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
