import Landing from "@/features/landing/Landing";
import Navigation from "@/components/Navigation";
import { publicOrigin } from "@/lib/public-origin";

const origin = publicOrigin();
export const metadata = {
  ...(origin && {
    alternates: { canonical: origin + "/" },
    openGraph: {
      title: "REVOLTA — Industrial material exchange",
      description: "Discover surplus materials and connect with suppliers around the world.",
      url: origin + "/",
      images: [origin + "/revolta.png"],
    },
  }),
  title: "REVOLTA \u2014 Give Industrial Materials a Second Life",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <>
      <Navigation active="/" />
      {(await searchParams).status === "logout-warning" && (
        <p role="alert" className="p-3 text-center text-error">
          Local cookies were cleared. Server sign-out could not be confirmed.
        </p>
      )}
      <Landing />
    </>
  );
}
