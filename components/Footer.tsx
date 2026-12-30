import Link from "next/link";
export default function Footer() {
  return (
    <footer className="bg-navy text-on-navy">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
            >
              <rect width="28" height="28" rx="6" fill="#176B4D"></rect>
              <path
                d="M8 9H15V16H8V9Z"
                stroke="#FFFFFF"
                strokeWidth="1.75"
              ></path>
              <path
                d="M13 12H20V19H13V12Z"
                stroke="#38A879"
                strokeWidth="1.75"
              ></path>
            </svg>
            <span className="font-headline text-headline-sm text-on-navy">
              ReUseGrid
            </span>
          </div>
          <p className="font-body text-body-md text-surface-subtle max-w-sm">
            Give Industrial Materials a Second Life. Global B2B exchange for
            industrial by-products and surplus feedstock.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-accent">Platform</span>
          <Link
            href="/marketplace"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            Marketplace
          </Link>
          <Link
            href="/explore"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            Explore Global Map
          </Link>
          <Link
            href="/listings/new"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            List a Material
          </Link>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-accent">Account</span>
          <Link
            href="/login"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            Company Login
          </Link>
          <Link
            href="/signup"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            Register Business
          </Link>
          <Link
            href="/dashboard"
            className="font-body text-body-sm text-surface-subtle hover:text-on-navy"
          >
            Company Dashboard
          </Link>
        </div>
      </div>
      <div className="border-t border-primary-dark">
        <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-4 flex flex-wrap items-center justify-between gap-4">
          <span className="font-body text-body-sm text-surface-subtle">
            © 2026 ReUseGrid Exchange. Simulated B2B prototype data marked DEMO.
          </span>
        </div>
      </div>
    </footer>
  );
}
