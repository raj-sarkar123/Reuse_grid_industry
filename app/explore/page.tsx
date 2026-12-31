import Navigation from "@/components/Navigation";
import GlobalMap from "@/features/map/GlobalMap";
export const metadata = {
  title: "Explore material pickups — ReUseGrid",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <>
      <Navigation active="/explore" />
      <GlobalMap
        provider={
          process.env.NODE_ENV === "development" &&
          !process.env.GEOAPIFY_API_KEY
            ? "Photon"
            : "Geoapify"
        }
      />
    </>
  );
}
