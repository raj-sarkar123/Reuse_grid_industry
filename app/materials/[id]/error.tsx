"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="company-shell">
      <h1 className="text-headline-lg">Material unavailable</h1>
      <button className="company-button self-start" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
