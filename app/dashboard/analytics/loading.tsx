export default function AnalyticsLoading() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-zinc-50 px-4 py-6 sm:py-8">
      <div className="w-full max-w-4xl space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl border border-zinc-200 bg-white" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
          <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
          <div className="h-24 rounded-2xl border border-zinc-200 bg-white" />
        </div>
        <div className="h-56 rounded-2xl border border-zinc-200 bg-white" />
      </div>
    </main>
  );
}
