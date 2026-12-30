import EditListing from "@/features/listings/EditListing";
import ListingForm from "@/features/listings/NewListing";
import Navigation from "@/components/Navigation";
import { workspace } from "@/features/company/data";
import { detail, options } from "@/features/listings/data";
export const metadata = { title: "Edit Material Listing — ReUseGrid" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const company = await workspace("/listings/" + id + "/edit");
  if (id === "demo")
    return (
      <>
        <Navigation active="/listings" />
        <EditListing />
      </>
    );
  const listing = await detail(id, company.id);
  return (
    <>
      <Navigation company={company} active="/listings" />
      <ListingForm
        key={listing.id + listing.version}
        listing={listing}
        {...await options()}
      />
    </>
  );
}
