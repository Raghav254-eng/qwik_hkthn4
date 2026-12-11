import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/dashboard/actions";
import CreateShopForm from "@/components/CreateShopForm";
import ShopCard from "@/components/ShopCard";

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .select("id, name, slug, default_service_minutes, is_open")
    .eq("owner_id", user.id)
    .maybeSingle();

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");

  return (
    <div className="w-full max-w-lg space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Welcome
          </h1>
          <p className="text-sm text-zinc-600">{user.email}</p>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
          >
            Log out
          </button>
        </form>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        {shopError ? (
          <p role="alert" className="text-sm text-red-600">
            Could not load your shop. Please refresh the page.
          </p>
        ) : shop ? (
          <ShopCard shop={shop} joinUrl={`${appUrl}/q/${shop.slug}`} />
        ) : (
          <CreateShopForm />
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-zinc-50 px-4 py-8 sm:items-center">
      <Suspense
        fallback={
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-zinc-500">Loading dashboard...</p>
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </main>
  );
}
