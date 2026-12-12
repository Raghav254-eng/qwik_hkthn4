export default function DashboardLoading() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-4xl space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl border border-zinc-200 bg-white" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-72 rounded-2xl border border-zinc-200 bg-white lg:col-span-7" />
          <div className="h-72 rounded-2xl border border-zinc-200 bg-white lg:col-span-5" />
        </div>
      </div>
    </main>
  );
}
