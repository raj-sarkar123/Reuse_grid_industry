import { requireVerifiedEmail } from "@/lib/auth/guards";
import { getServerClient } from "@/lib/supabase/server";
import Navigation from "@/components/Navigation";
import Link from "next/link";
import Inbox from "./Inbox";
export async function MessagesPage({ thread }: { thread?: string }) {
  await requireVerifiedEmail("/messages" + (thread ? "/" + thread : ""));
  const { data, error } = await (
    await getServerClient()
  )
    .from("organization_members")
    .select("organization_id")
    .maybeSingle();
  return (
    <>
      <Navigation active="/messages" />
      {data ? (
        <Inbox thread={thread} />
      ) : (
        <main className="company-shell">
          <h1 className="text-headline-lg">Messages</h1>
          {error ? (
            <p>Company membership is temporarily unavailable.</p>
          ) : (
            <Link href="/onboarding/company" className="company-button">
              Create your company profile to send inquiries
            </Link>
          )}
        </main>
      )}
    </>
  );
}
