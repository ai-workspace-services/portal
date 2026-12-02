import type { MetadataRoute } from "next";

import {
  publicDiscovery,
  publicProductRoutes,
} from "@/data/content/public-discovery";
import { COMPANY_SITE_URL } from "@/lib/company";
import { getDocCollections } from "@/lib/docsServiceClient";
import { docCatalogEntries } from "@/lib/public-sitemap";

// Runtime credentials for content-service are not necessarily present during
// the image build. Never bake an empty build-time catalog into the sitemap.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = [
    "/",
    "/products/xconnect/referral",
    "/ebooks",
    ...publicDiscovery.resources.map(({ href }) => href),
    ...publicProductRoutes,
  ];
  // Content-service publishes the canonical blog sitemap on the console host.
  const entries: MetadataRoute.Sitemap = [...new Set(paths)]
    .filter((route) => route !== "/blogs")
    .map((route) => ({ url: `${COMPANY_SITE_URL}${route}` }));
  const collections = await Promise.all([
    getDocCollections("zh", { summary: true }),
    getDocCollections("en", { summary: true }),
  ])
    .then((results) => results.flat())
    .catch((error) => {
      console.warn("Sitemap documentation catalog unavailable", error);
      return [];
    });
  entries.push(...docCatalogEntries(COMPANY_SITE_URL, collections));
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}
