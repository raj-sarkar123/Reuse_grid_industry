import Dashboard from "@/features/company/Dashboard";
import Navigation from "@/components/Navigation";
export const metadata = { title: "Company Dashboard \u2014 ReUseGrid" };
import { workspace } from "@/features/company/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const company = await workspace("/dashboard");
  return (
    <>
      <Navigation active="/dashboard" company={company} />
      {(await searchParams).status === "verified" && (
        <p role="status" className="text-center p-3 bg-success-container">
          Email verified. You are signed in.
        </p>
      )}
      {(await searchParams).status === "created" && (
        <p role="status" className="bg-success-container p-3 text-center">
          Company created successfully.
        </p>
      )}
      <Dashboard company={company} />
    </>
  );
}
