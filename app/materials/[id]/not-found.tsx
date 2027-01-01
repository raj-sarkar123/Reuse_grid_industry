import { PackageSearch } from "lucide-react";
import Link from "next/link";
export default function Missing() {
  return (
    <main className="company-shell">
      <PackageSearch aria-hidden className="text-primary" />
      <h1 className="text-headline-lg">
        Material not found or no longer available
      </h1>
      <p>
        This link may be incorrect or the seller may have withdrawn the listing.
      </p>
      <Link className="company-button self-start" href="/marketplace">
        Browse available materials
      </Link>
    </main>
  );
}
