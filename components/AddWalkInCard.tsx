"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addWalkIn } from "@/app/dashboard/actions";
import WalkInSlip, { type WalkInSlipData } from "@/components/WalkInSlip";

export default function AddWalkInCard({ appUrl }: { appUrl: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [slip, setSlip] = useState<WalkInSlipData | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;

    setError(null);
    const submittedName = name;

    startTransition(async () => {
      const result = await addWalkIn(submittedName);
      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.slip) {
        const issuedAtLabel = new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date());

        setSlip({ ...result.slip, issuedAtLabel });
        setName("");
      }

      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-zinc-900">
          Add walk-in customer
        </h2>
        <p className="mt-1 text-xs text-zinc-600">
          For customers without a phone. Issues a normal ticket and slip.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="walkin-name"
            className="block text-sm font-medium text-zinc-800"
          >
            Customer name
          </label>
          <input
            id="walkin-name"
            name="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ramesh"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-indigo-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {isPending ? "Adding..." : "Add and print slip"}
        </button>
      </form>

      {slip && <WalkInSlip slip={slip} appUrl={appUrl} />}
    </div>
  );
}
