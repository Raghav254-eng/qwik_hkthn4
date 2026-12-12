"use client";

import { useState, useTransition } from "react";
import { createShopAction } from "@/app/dashboard/actions";

export default function CreateShopForm() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);

    startTransition(async () => {
      const result = await createShopAction(formData);
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-zinc-900">
          Create your shop
        </h2>
        <p className="mt-1 text-sm text-zinc-600">
          Set up your queue in seconds to get a shareable customer link.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="shop-name"
          className="block text-sm font-medium text-zinc-700"
        >
          Shop name
        </label>
        <input
          id="shop-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={60}
          placeholder="e.g. City Dental Clinic"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-indigo-600 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="service-minutes"
          className="block text-sm font-medium text-zinc-800"
        >
          Average service minutes
        </label>
        <input
          id="service-minutes"
          name="default_service_minutes"
          type="number"
          required
          min={1}
          max={60}
          defaultValue={10}
          className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 focus:border-indigo-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isPending ? "Creating shop..." : "Create shop"}
      </button>
    </form>
  );
}
