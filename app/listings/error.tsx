"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="company-shell">
      <h1 className="text-headline-lg">Listings unavailable</h1>
      <p>
        Check the connection and that migrations 0005 and 0006 are installed.
      </p>
      <button className="company-button self-start" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
