import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import {
  publicDiscovery,
  publicProductRoutes,
} from "@/data/content/public-discovery";
import { getDocCollections } from "@/lib/docsServiceClient";
import { docCatalogEntries } from "@/lib/public-sitemap";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

// Runtime credentials for content-service are not necessarily present during
// the image build. Never bake an empty build-time catalog into the sitemap.
export const dynamic = "force-dynamic";

const SVC_PLUS_PUBLIC_ROUTES = [
  "/",
  "/products",
  ...publicProductRoutes,
  "/prices",
  "/download",
  "/docs",
  "/about",
  "/company",
  "/contact",
  "/support",
  "/privacy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);

  if (profile === "console" || profile === "internal") {
    return [];
  }

  if (profile === "xconnect") {
    return [
      { url: `${XCONNECT_ORIGIN}/` },
      { url: `${XCONNECT_ORIGIN}/referral` },
    ];
  }

  if (profile === "svc-plus") {
    return [...new Set(SVC_PLUS_PUBLIC_ROUTES)].map((route) => ({
      url: `${SVC_PLUS_ORIGIN}${route}`,
    }));
  }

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
    .map((route) => ({ url: `${BRAND_ORIGIN}${route}` }));
  const collections = await Promise.all([
    getDocCollections("zh", { summary: true }),
    getDocCollections("en", { summary: true }),
  ])
    .then((results) => results.flat())
    .catch((error) => {
      console.warn("Sitemap documentation catalog unavailable", error);
      return [];
    });
  entries.push(...docCatalogEntries(BRAND_ORIGIN, collections));
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}
