import { photoUrl } from "@/features/listings/schema";
import ProductDetail from "@/features/marketplace/ProductDetail";
import MaterialDetail from "@/features/marketplace/MaterialDetail";
import Navigation from "@/components/Navigation";
import Link from "next/link";
import { product, base } from "@/features/marketplace/data";
import { notFound, redirect } from "next/navigation";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const item = id === "demo" ? null : await product(id);
  if (
    !item ||
    typeof item === "string" ||
    item.status !== "available" ||
    id !== item.slug
  )
    return {
      title: "Material details — ReUseGrid",
      robots: { index: false, follow: false },
    };
  const title =
    item.title +
    " · " +
    item.company.name +
    " · " +
    item.slug.slice(-8) +
    " — ReUseGrid";
  const description = item.description.replace(/\s+/g, " ").slice(0, 160);
  const url = base + "/materials/" + item.slug;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: !item.is_demo, follow: true },
    openGraph: {
      title,
      description,
      url,
      images: item.photos.length
        ? [
            {
              url:
                base + photoUrl(item.organization_id, item.id, item.photos[0]),
              alt: item.title,
            },
          ]
        : [],
    },
  };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  if (id === "demo")
    return (
      <>
        <Navigation active="/materials/[id]" />
        <MaterialDetail />
      </>
    );
  const item = await product(id);
  if (!item) notFound();
  if (typeof item === "string")
    return (
      <>
        <Navigation active="/marketplace" />
        <main className="company-shell">
          <h1 className="text-headline-lg">
            {item === "limited"
              ? "Too many requests. Try again in a minute."
              : "Material temporarily unavailable"}
          </h1>
          <Link href="/marketplace" className="text-primary">
            Return to marketplace
          </Link>
        </main>
      </>
    );
  if (item.status === "available" && id !== item.slug)
    redirect("/materials/" + item.slug);
  return <ProductDetail item={item} />;
}
