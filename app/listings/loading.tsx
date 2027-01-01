export default function Loading() {
  return (
    <main
      className="company-shell inventory motion-safe:animate-pulse"
      role="status"
      aria-label="Fetching listings"
    >
      <div className="h-8 w-44 rounded bg-border" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((key) => (
          <div
            key={key}
            className="flex gap-3 p-3 border border-border rounded bg-surface-card"
          >
            <div className="w-20 h-20 rounded bg-surface-subtle" />
            <div className="flex-1 space-y-3 pt-2">
              <div className="w-4/5 h-4 bg-border rounded" />
              <div className="w-1/2 h-3 bg-surface-subtle rounded" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
