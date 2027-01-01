import Navigation from "@/components/Navigation";
import { getCurrentProfile } from "@/lib/auth/guards";
import { editorCompany } from "@/features/company/data";
import Summary from "@/features/company/Summary";
import CompanyProfile from "@/features/company/CompanyProfile";
export const metadata = { title: "Company Profile & Location — REVOLTA" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const company = await editorCompany();
  const ready = company || (await getCurrentProfile());
  return (
    <>
      <Navigation active="/company/profile" company={company ?? undefined} />
      <main className="company-shell">
        {(await searchParams).saved === "1" && (
          <p
            role="status"
            className="rounded p-3 text-success bg-success-container"
          >
            Company profile updated.
          </p>
        )}
        {company ? (
          <Summary company={company} owner />
        ) : (
          <header>
            <p className="kicker">Company setup · 2 / 2</p>
            <h1 className="text-headline-lg">Complete your company profile</h1>
            <p>
              Save your company information and headquarters to open your
              dashboard.
            </p>
          </header>
        )}
        {ready ? (
          <CompanyProfile
            key={company?.updated_at}
            photon={
              process.env.NODE_ENV === "development" &&
              !process.env.GEOAPIFY_API_KEY
            }
            company={company ?? undefined}
          />
        ) : (
          <p role="alert">
            Your account profile is unavailable.{" "}
            <a href="/company/profile">Retry setup</a> or contact support. Do
            not register again.
          </p>
        )}
      </main>
    </>
  );
}
