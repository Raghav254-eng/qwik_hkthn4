"use client";

import { useRef, useState, useTransition } from "react";
import {
  loginAction,
  signupAction,
  type AuthActionState,
} from "@/app/login/actions";

export default function LoginForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<AuthActionState>({});
  const [isPending, startTransition] = useTransition();

  function runAuth(action: (formData: FormData) => Promise<AuthActionState>) {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;

    const formData = new FormData(form);
    setState({});
    startTransition(async () => {
      const result = await action(formData);
      if (result) {
        setState(result);
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        runAuth(loginAction);
      }}
      className="space-y-4"
    >
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </div>
      )}

      {state.message && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          {state.message}
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-zinc-700"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-indigo-600 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-zinc-800"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete="current-password"
          placeholder="At least 6 characters"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-indigo-600 focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-2 pt-2 sm:flex-row">
        <button
          type="submit"
          disabled={isPending}
          className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {isPending ? "Please wait..." : "Log in"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => runAuth(signupAction)}
          className="min-h-[44px] flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-base font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 disabled:opacity-50"
        >
          {isPending ? "Please wait..." : "Sign up"}
        </button>
      </div>
    </form>
  );
}
