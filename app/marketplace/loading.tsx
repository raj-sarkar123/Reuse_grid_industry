export default function Loading() {
  return (
    <main className="company-shell animate-pulse" role="status">
      <p className="text-headline-sm">Loading marketplace…</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            className="rounded h-72 bg-surface-subtle border border-border"
            key={i}
          />
        ))}
      </div>
    </main>
  );
}
