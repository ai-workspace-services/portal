import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { resolveHostProfile } from "@/lib/seoHostPolicy";
import { loadHostPublicCatalog } from "@/server/publicHostCatalog";

// Runtime credentials for content-service are not necessarily present during
// the image build. Never bake an empty build-time catalog into the sitemap.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const catalog = await loadHostPublicCatalog(profile);

  return catalog.sitemapEntries;
}
