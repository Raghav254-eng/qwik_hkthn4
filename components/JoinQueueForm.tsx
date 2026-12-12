"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function JoinQueueForm({
  slug,
  isOpen,
}: {
  slug: string;
  isOpen: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const storageKey = `queue-token-${slug}`;

  useEffect(() => {
    const savedToken = localStorage.getItem(storageKey);
    if (savedToken) {
      router.replace(`/t/${savedToken}`);
    }
  }, [router, storageKey]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isOpen || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const existingToken = localStorage.getItem(storageKey) || undefined;
      const response = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, existingToken }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.token) {
        setError(data.error || "Could not join the queue. Please try again.");
        setIsSubmitting(false);
        return;
      }

      localStorage.setItem(storageKey, data.token);
      router.push(`/t/${data.token}`);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setIsSubmitting(false);
    }
  }

  if (!isOpen) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center text-sm text-zinc-600">
        The queue is closed. Please check back later.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
          htmlFor="customer-name"
          className="block text-sm font-medium text-zinc-700"
        >
          Your name
        </label>
        <input
          id="customer-name"
          name="name"
          type="text"
          required
          minLength={1}
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-indigo-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSubmitting ? "Joining queue..." : "Join queue"}
      </button>
    </form>
  );
}
