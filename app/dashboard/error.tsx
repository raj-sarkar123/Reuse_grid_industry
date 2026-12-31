"use client";
import Link from "next/link";
export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <main className="company-shell">
      <section role="alert" className="company-panel">
        <h1 className="text-headline-md">Dashboard unavailable</h1>
        <p>We couldn’t load your workspace. Try again in a moment.</p>
        <div className="flex flex-wrap gap-4 items-center">
          <button className="company-button" onClick={reset}>
            Try again
          </button>
          <Link href="/listings">My Listings</Link>
        </div>
      </section>
    </main>
  );
}
