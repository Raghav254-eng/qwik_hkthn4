export default function JoinLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm animate-pulse">
        <div className="h-7 w-2/3 rounded-lg bg-zinc-200" />
        <div className="h-20 rounded-xl bg-zinc-100" />
        <div className="h-12 rounded-xl bg-zinc-200" />
      </div>
    </main>
  );
}
