export default function Loading() {
  return (
    <main role="status" className="company-shell motion-safe:animate-pulse">
      <span className="sr-only">Loading dashboard…</span>
      <div className="h-16 w-2/3 bg-surface-subtle rounded-md" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 rounded-md bg-surface-subtle" />
        ))}
      </div>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 h-96 rounded-md bg-surface-subtle" />
        <div className="h-96 rounded-md bg-surface-subtle" />
      </div>
    </main>
  );
}
