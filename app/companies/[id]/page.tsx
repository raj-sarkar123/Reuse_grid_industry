import { z } from "zod";
import { notFound } from "next/navigation";
import Link from "next/link";
import { photoUrl } from "@/features/listings/schema";
import Navigation from "@/components/Navigation";
import Summary from "@/features/company/Summary";
import { publicClient, publicCompany } from "@/features/company/data";
import { MapPreview } from "@/features/company/LocationPicker";
export const metadata = { title: "Company profile — ReUseGrid" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const company = await publicCompany(id);
  if (!company) notFound();
  const { data: materials, error } = await publicClient().rpc(
    "company_materials",
    { company_id: id },
  );
  const {
    website,
    description,
    email,
    phone,
    country,
    state,
    city,
    latitude,
    longitude,
  } = company;
  return (
    <>
      <Navigation active="/companies" />
      <main className="company-shell">
        <Summary company={company} />
        <div className="grid lg:grid-cols-2 gap-8">
          <section className="company-panel break-words">
            <h2 className="text-headline-sm border-b border-border pb-3">
              About the company
            </h2>
            <p className="text-body-md whitespace-pre-line">
              {description || company.industry}
            </p>
            {website && (
              <a
                className="text-primary underline break-all"
                href={website}
                rel="noopener noreferrer nofollow"
                target="_blank"
              >
                {website}
              </a>
            )}
            {(email || phone) && (
              <h3 className="text-title-md">Business contact</h3>
            )}
            {email && (
              <a className="text-primary" href={"mailto:" + email}>
                {email}
              </a>
            )}
            {phone && (
              <a className="text-primary" href={"tel:" + phone}>
                {phone}
              </a>
            )}
          </section>
          <section className="company-panel">
            <h2 className="text-headline-sm">Company headquarters</h2>
            <p className="text-body-md">
              {city}, {state}, {country} · Approximate location
            </p>
            <MapPreview point={{ latitude, longitude }} />
          </section>
        </div>
        <section className="company-panel">
          <h2 className="text-headline-sm">Recently published materials</h2>
          {error ? (
            <p>Materials unavailable.</p>
          ) : materials?.length ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {materials.map(
                (l: {
                  id: string;
                  title: string;
                  photo: string;
                  is_demo: boolean;
                }) => (
                  <Link
                    className="text-label-lg text-primary"
                    key={l.id}
                    href={"/materials/" + l.id}
                  >
                    <img
                      className="w-full aspect-video object-cover rounded mb-2"
                      alt=""
                      loading="lazy"
                      src={photoUrl(id, l.id, l.photo) + "?thumb"}
                    />
                    {l.is_demo && "DEMO · "}
                    {l.title}
                  </Link>
                ),
              )}
            </div>
          ) : (
            <p>No materials published yet.</p>
          )}
        </section>
      </main>
    </>
  );
}
