import Link from "next/link";
import { Plus } from "lucide-react";
import { completion, type Company } from "./schema";
import { CompanyLogo } from "./Summary";
export default function Dashboard({ company }: { company: Company }) {
  const percent = completion(company);
  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-gutter-xl py-8 flex flex-col gap-8">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CompanyLogo company={company} />
            <h1 className="min-w-0 break-words font-headline text-headline-lg text-on-surface">
              Welcome back, {company.name}
            </h1>
          </div>
          <p className="font-body text-body-md text-text-secondary">
            {company.industry} · {company.city}, {company.state},{" "}
            {company.country}
          </p>
        </div>
        <Link
          href="/listings/new"
          className="self-start inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-label-lg"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Publish New Material</span>
        </Link>
      </section>

      <section className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 flex flex-col gap-2">
          <div className="flex items-center justify-between max-w-md">
            <span className="font-label text-label-lg text-on-surface">
              Company Profile Completion
            </span>
            <span className="font-mono text-mono-md text-primary tabular-nums">
              {percent}%
            </span>
          </div>
          <div className="w-full max-w-md h-2 rounded-full bg-surface-subtle overflow-hidden">
            <div
              className="h-full bg-primary rounded-full"
              style={{ width: percent + "%" }}
            ></div>
          </div>
          <p className="font-body text-body-sm text-text-secondary">
            Headquarters confirmed.{" "}
            {percent === 100
              ? "Your profile is complete."
              : "Add optional details to complete your profile."}
          </p>
        </div>
        <Link
          href={"/companies/" + company.id}
          className="text-label-lg text-primary"
        >
          View public profile
        </Link>
        <Link
          href="/company/profile"
          className="self-start sm:self-center px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-subtle font-label text-label-lg text-on-surface"
        >
          Edit profile
        </Link>
      </section>

      <section className="company-panel">
        <h2 className="text-headline-sm">My Listings</h2>
        <p>View your inventory, edit pickup details or update availability.</p>
        <Link className="company-button self-start" href="/listings">
          Manage listings
        </Link>
      </section>
    </main>
  );
}
