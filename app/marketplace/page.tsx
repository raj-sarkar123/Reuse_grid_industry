import Marketplace from "@/features/marketplace/Marketplace";
import Navigation from "@/components/Navigation";
import { query } from "@/features/marketplace/query";
import { base, search } from "@/features/marketplace/data";
type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export async function generateMetadata({ searchParams }: Props) {
  const params = await searchParams;
  return {
    title: "Discover Industrial Materials — ReUseGrid",
    description:
      "Explore available industrial materials by category, quantity, price and pickup location.",
    alternates: { canonical: base + "/marketplace" },
    robots: { index: !Object.keys(params).length, follow: true },
  };
}
export default async function Page({ searchParams }: Props) {
  const parsed = query.safeParse(await searchParams);
  const result = parsed.success
    ? await search(parsed.data)
    : parsed.error.issues[0].path.length
      ? "Invalid search filters. Reset them to continue."
      : parsed.error.issues[0].message;
  return (
    <>
      <Navigation active="/marketplace" />
      <Marketplace filters={parsed.data ?? {}} result={result} />
    </>
  );
}
