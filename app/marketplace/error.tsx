"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="company-shell">
      <h1 className="text-headline-lg">Marketplace unavailable</h1>
      <button className="company-button self-start" onClick={reset}>
        Try again
      </button>
      <a className="text-primary" href="/marketplace">
        Clear filters
      </a>
    </main>
  );
}
