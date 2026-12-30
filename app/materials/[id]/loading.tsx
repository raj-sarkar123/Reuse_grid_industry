export default function Loading() {
  return (
    <main role="status" className="company-shell animate-pulse">
      <p>Loading material…</p>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="aspect-[4/3] bg-surface-subtle rounded" />
        <div className="h-60 bg-surface-subtle rounded" />
      </div>
    </main>
  );
}
