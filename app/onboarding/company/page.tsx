import { Building2 } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { StatePanel } from "@/components/StatePanel";
import Navigation from "@/components/Navigation";
import CompanyProfile from "@/features/company/CompanyProfile";
import { onboarding } from "@/features/company/data";
export const metadata = { title: "Create company — ReUseGrid" };
export default async function Page() {
  const ready = await onboarding();
  const profile = ready ? await getCurrentProfile() : null;
  return (
    <>
      <Navigation active="/onboarding/company" />
      <main className="company-shell">
        <header>
          <h1 className="text-headline-lg flex items-center gap-2">
            <Building2 aria-hidden />
            Create your company profile
          </h1>
          <p className="text-body-md text-text-secondary">
            Tell buyers and suppliers about your company and confirm its
            headquarters.
          </p>
        </header>
        {ready && !profile && (
          <StatePanel
            title="Account profile unavailable"
            action={<a href="/onboarding/company">Check again</a>}
          >
            Your sign-in is valid, but your personal profile is missing. Contact
            support if this continues.
          </StatePanel>
        )}
        {ready ? (
          <CompanyProfile
            photon={
              process.env.NODE_ENV === "development" &&
              !process.env.GEOAPIFY_API_KEY
            }
          />
        ) : (
          <section className="company-panel" role="status">
            <h2 className="text-headline-sm">Company setup is pending</h2>
            <p>
              Your account is signed in. Company registration will be available
              once the database update is complete.
            </p>
            {process.env.NODE_ENV === "development" && (
              <p>
                Apply migrations 0003 and 0004 in Supabase SQL Editor, then
                refresh this page.
              </p>
            )}
            <a className="company-button self-start" href="/onboarding/company">
              Check again
            </a>
          </section>
        )}
      </main>
    </>
  );
}
