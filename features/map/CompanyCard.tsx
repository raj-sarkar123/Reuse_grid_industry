import Link from "next/link";
import { Building2, X, ArrowRight } from "lucide-react";
import LogoImage from "@/components/LogoImage";
import { href } from "../marketplace/query";
import { useListings } from "./useListings";
import type { CompanyPreview } from "./query";
export default function CompanyCard({
  id,
  close,
}: {
  id: string;
  close: () => void;
}) {
  const {
    data: c,
    error,
    retry,
  } = useListings<CompanyPreview>(
    JSON.stringify({ id }),
    0,
    "/api/map/companies",
  );
  return (
    <aside
      aria-label="Company headquarters preview"
      className="absolute z-20 bottom-8 left-3 right-3 lg:top-4 lg:left-auto lg:bottom-auto lg:right-4 lg:w-80 xl:w-88 max-h-[48%] lg:max-h-[calc(100%-3rem)] rounded-md border border-border bg-surface-card shadow-md overflow-auto [overflow-wrap:anywhere] p-4 grid gap-3 text-body-sm"
    >
      <div className="flex items-center justify-between text-label-md text-headquarters">
        <span>{c?.is_demo && "DEMO · "}Approximate headquarters</span>
        <button
          className="p-1"
          aria-label="Close company preview"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button onClick={retry} className="underline">
            Retry
          </button>
        </p>
      ) : !c ? (
        <p role="status">Loading company…</p>
      ) : (
        <>
          <div className="flex gap-3 items-center">
            {c.logo_version ? (
              <LogoImage
                className="shrink-0 rounded border border-border w-12 h-12 object-contain"
                alt={c.name + " logo"}
                src={
                  "/api/company-logo/" +
                  c.id +
                  "?v=" +
                  encodeURIComponent(c.logo_version)
                }
              />
            ) : (
              <Building2 className="shrink-0 w-12 h-12 p-2 text-headquarters bg-surface-subtle rounded" />
            )}
            <div>
              <h2 className="text-title-md">{c.name}</h2>
              <p>{c.industry}</p>
            </div>
          </div>
          <p className="text-text-secondary">
            {c.city}, {c.country}
          </p>
          {c.summary && <p className="line-clamp-3">{c.summary}</p>}
          <strong>
            {c.available} available {c.available === 1 ? "listing" : "listings"}
          </strong>
          <Link
            className="company-button flex items-center justify-between"
            href={"/companies/" + c.id}
            prefetch={false}
          >
            View Company Profile <ArrowRight size={16} />
          </Link>
          <Link
            className="text-primary text-center text-label-lg py-1"
            href={href({ company: c.id })}
            prefetch={false}
          >
            View Company’s Materials
          </Link>
        </>
      )}
    </aside>
  );
}
