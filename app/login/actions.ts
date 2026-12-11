"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { authSchema } from "@/lib/validators/auth";

export type AuthActionState = {
  error?: string;
  message?: string;
};

function toFriendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email before logging in. To turn this off for the hackathon, go to Supabase Dashboard → Authentication → Providers → Email and disable Confirm email.";
  }
  if (lower.includes("user already registered")) {
    return "An account with this email already exists. Try logging in instead.";
  }
  return message || "Authentication failed. Please try again.";
}

export async function authAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const intent = formData.get("intent");
  const parsed = authSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
    return { error: firstIssue };
  }

  const { email, password } = parsed.data;
  const supabase = await createClient();

  if (intent === "signup") {
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      return { error: toFriendlyAuthError(error.message) };
    }

    // When email confirmation is enabled in Supabase, signUp returns no session.
    if (!data.session) {
      return {
        message:
          "Check your email to confirm your account before logging in. To turn confirmation off for the hackathon, open Supabase Dashboard → Authentication → Providers → Email and disable Confirm email.",
      };
    }

    redirect("/dashboard");
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: toFriendlyAuthError(error.message) };
  }

  redirect("/dashboard");
}
