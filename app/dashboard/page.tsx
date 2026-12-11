import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/dashboard/actions";

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        Welcome
      </h1>
      <p className="mt-2 text-sm text-zinc-600">{user.email}</p>

      <form action={logoutAction} className="mt-6">
        <button
          type="submit"
          className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-100 sm:w-auto"
        >
          Log out
        </button>
      </form>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-zinc-500">Loading dashboard...</p>
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </main>
  );
}
