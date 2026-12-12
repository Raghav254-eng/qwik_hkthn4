import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LoginForm from "@/components/LoginForm";

async function LoginContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Qwik Owner
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Log in or create an account to manage your queue.
        </p>

        <div className="mt-6">
          <Suspense
            fallback={
              <div className="space-y-4 animate-pulse">
                <div className="h-11 rounded-xl bg-zinc-200" />
                <div className="h-11 rounded-xl bg-zinc-200" />
                <div className="h-11 rounded-xl bg-zinc-200" />
              </div>
            }
          >
            <LoginContent />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
