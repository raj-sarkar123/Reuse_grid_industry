import { requireVerifiedEmail } from "@/lib/auth/guards";
import { membershipForRequest } from "@/features/company/data";
import { Suspense } from "react";
import Navigation from "@/components/Navigation";
import Link from "next/link";
import Inbox from "./Inbox";
export async function MessagesPage({ thread }: { thread?: string }) {
  await requireVerifiedEmail("/messages" + (thread ? "/" + thread : ""));
  return (
    <>
      <Suspense fallback={<div className="h-16" />}>
        <Navigation active="/messages" />
      </Suspense>
      <Suspense
        fallback={
          <p role="status" className="p-4">
            Opening inbox…
          </p>
        }
      >
        <CompanyInbox />
      </Suspense>
    </>
  );
}
async function CompanyInbox() {
  const { data, error } = await membershipForRequest();
  return (
    <>
      {data ? (
        <Inbox key={data.organization_id} />
      ) : (
        <main className="company-shell">
          <h1 className="text-headline-lg">Messages</h1>
          {error ? (
            <p>Company membership is temporarily unavailable.</p>
          ) : (
            <Link href="/company/profile" className="company-button">
              Create your company profile to send inquiries
            </Link>
          )}
        </main>
      )}
    </>
  );
}
