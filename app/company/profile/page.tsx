import Navigation from "@/components/Navigation";
import { workspace } from "@/features/company/data";
import Summary from "@/features/company/Summary";
import CompanyProfile from "@/features/company/CompanyProfile";
export const metadata = { title: "Company Profile & Location — ReUseGrid" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const company = await workspace("/company/profile");
  return (
    <>
      <Navigation active="/company/profile" company={company} />
      <main className="company-shell">
        {(await searchParams).saved === "1" && (
          <p
            role="status"
            className="rounded p-3 text-success bg-success-container"
          >
            Company profile updated.
          </p>
        )}
        <Summary company={company} owner />
        <CompanyProfile
          photon={
            process.env.NODE_ENV === "development" &&
            !process.env.GEOAPIFY_API_KEY
          }
          company={company}
        />
      </main>
    </>
  );
}
