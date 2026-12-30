import ListingForm from "@/features/listings/NewListing";
import Navigation from "@/components/Navigation";
import { workspace } from "@/features/company/data";
import { options } from "@/features/listings/data";
export const metadata = { title: "List Your Industrial Material — ReUseGrid" };
export default async function Page() {
  const company = await workspace("/listings/new");
  return (
    <>
      <Navigation company={company} active="/listings" />
      <ListingForm {...await options()} />
    </>
  );
}
