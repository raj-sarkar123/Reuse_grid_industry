import LogoImage from "@/components/LogoImage";
import { Building2 } from "lucide-react";
import Link from "next/link";
import { logoUrl, type PublicCompany } from "./schema";
export function CompanyLogo({ company }: { company: PublicCompany }) {
  const src = logoUrl(company);
  return src ? (
    <LogoImage
      className="w-16 h-16 object-contain border border-border bg-white rounded shrink-0"
      src={src}
      alt={company.name + " logo"}
    />
  ) : (
    <Building2
      size={64}
      className="p-3 bg-surface-subtle rounded text-primary shrink-0"
    />
  );
}
export default function Summary({
  company,
  owner = false,
  editable = false,
}: {
  company: PublicCompany;
  owner?: boolean;
  editable?: boolean;
}) {
  return (
    <section className="identity bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
      <div className="flex items-start gap-4 min-w-0">
        <CompanyLogo company={company} />
        <div className="flex flex-col gap-1 min-w-0 break-words">
          <p className="kicker mb-2">
            {owner ? "Company workspace" : "Company profile"}
          </p>
          <h1 className="text-headline-lg">
            {company.is_demo && (
              <span className="mr-2 bg-navy text-white px-2 py-1 rounded text-label-md">
                DEMO
              </span>
            )}
            {company.name}
          </h1>
          <p className="text-body-md text-text-secondary">
            {company.industry} · {company.city}, {company.state},{" "}
            {company.country}
          </p>
          {owner && (
            <p className="font-mono text-mono-md text-primary">
              HQ {company.latitude.toFixed(5)}, {company.longitude.toFixed(5)}
            </p>
          )}
        </div>
      </div>
      {editable && (
        <Link href="/company/profile" className="company-button">
          Edit Company Profile
        </Link>
      )}
      {owner && (
        <Link
          href={"/companies/" + company.id}
          className="shrink-0 border border-border-strong rounded py-2 px-4 text-label-lg hover:bg-surface-subtle"
        >
          View public profile
        </Link>
      )}
    </section>
  );
}
