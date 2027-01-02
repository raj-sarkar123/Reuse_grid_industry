import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/public-origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = publicOrigin();
  return origin ? ["/", "/marketplace", "/explore"].map(path => ({ url: origin + path })) : [];
}
