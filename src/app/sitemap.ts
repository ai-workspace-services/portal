import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import {
  publicDiscovery,
  publicProductRoutes,
} from "@/data/content/public-discovery";
import { staticSitemapEntries } from "@/lib/public-sitemap";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

// Host comes from the request, so this cannot be a build-time static file.
// Keep the handler free of content-service calls: Google Search Console
// reports "Couldn't fetch" when /sitemap.xml waits on that catalog or 504s.
// Doc URLs are already published at /docs/sitemap.xml.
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
    return staticSitemapEntries(XCONNECT_ORIGIN, ["/", "/referral"]);
  }

  if (profile === "svc-plus") {
    return staticSitemapEntries(SVC_PLUS_ORIGIN, SVC_PLUS_PUBLIC_ROUTES);
  }

  const paths = [
    "/",
    "/products/xconnect/referral",
    "/ebooks",
    ...publicDiscovery.resources.map(({ href }) => href),
    ...publicProductRoutes,
  ];
  // Blogs stay on the console host sitemap. Docs stay on /docs/sitemap.xml.
  return staticSitemapEntries(
    BRAND_ORIGIN,
    [...new Set(paths)].filter((route) => route !== "/blogs"),
  );
}
