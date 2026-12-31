import Dashboard from "@/features/company/Dashboard";
import Navigation from "@/components/Navigation";
export const metadata = { title: "Company Dashboard \u2014 ReUseGrid" };
import { dashboard } from "@/features/dashboard/data";
import { dashboardQuery } from "@/features/dashboard/schema";
import { notFound } from "next/navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const result = dashboardQuery.safeParse(await searchParams);
  if (!result.success) notFound();
  const data = await dashboard(result.data);
  const { company } = data;
  return (
    <>
      <Navigation active="/dashboard" company={company} />
      {result.data.status === "verified" && (
        <p role="status" className="text-center p-3 bg-success-container">
          Email verified. You are signed in.
        </p>
      )}
      {result.data.status === "created" && (
        <p role="status" className="bg-success-container p-3 text-center">
          Company created successfully.
        </p>
      )}
      <Dashboard {...data} />
    </>
  );
}
