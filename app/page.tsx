import Landing from "@/features/landing/Landing";
import Navigation from "@/components/Navigation";
export const metadata = {
  title: "ReUseGrid \u2014 Give Industrial Materials a Second Life",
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
