"use client";
import Link from "next/link";
export default function CompanyError({ reset }: { reset: () => void }) {
  return (
    <main className="company-shell">
      <section className="company-panel" role="alert">
        <h1 className="text-headline-md">Company information unavailable</h1>
        <p>We couldn’t load this profile. Try again in a moment.</p>
        <div className="flex gap-4 items-center">
          <button onClick={reset} className="company-button">
            Try again
          </button>
          <Link href="/">Home</Link>
        </div>
      </section>
    </main>
  );
}
