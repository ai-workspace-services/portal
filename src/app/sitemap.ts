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
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

// Runtime credentials for content-service are not necessarily present during
// the image build. Never bake an empty build-time catalog into the sitemap.
export const dynamic = "force-dynamic";

const SITEMAP_DOCS_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedDocsEntries: MetadataRoute.Sitemap | null = null;
let cachedDocsExpiresAt = 0;
let inflightDocsPromise: Promise<MetadataRoute.Sitemap> | null = null;

function isDocsServiceConfigured(): boolean {
  return Boolean(process.env.DOCS_SERVICE_URL?.trim());
}

async function resolveCachedDocCatalogEntries(): Promise<MetadataRoute.Sitemap> {
  if (!isDocsServiceConfigured()) {
    return [];
  }

  if (process.env.VITEST) {
    const collections = await Promise.all([
      getDocCollections("zh", { summary: true }),
      getDocCollections("en", { summary: true }),
    ])
      .then((results) => results.flat())
      .catch((error) => {
        console.warn("Sitemap documentation catalog unavailable", error);
        return [];
      });
    return docCatalogEntries(BRAND_ORIGIN, collections);
  }

  const now = Date.now();
  if (cachedDocsEntries && now < cachedDocsExpiresAt) {
    return cachedDocsEntries;
  }

  if (!inflightDocsPromise) {
    inflightDocsPromise = Promise.all([
      getDocCollections("zh", { summary: true }),
      getDocCollections("en", { summary: true }),
    ])
      .then((results) => {
        const entries = docCatalogEntries(BRAND_ORIGIN, results.flat());
        if (entries.length > 0) {
          cachedDocsEntries = entries;
          cachedDocsExpiresAt = Date.now() + SITEMAP_DOCS_CACHE_TTL_MS;
        }
        return entries;
      })
      .catch((error) => {
        console.warn("Sitemap documentation catalog unavailable", error);
        return cachedDocsEntries ?? [];
      })
      .finally(() => {
        inflightDocsPromise = null;
      });
  }

  return inflightDocsPromise;
}

const SVC_PLUS_PUBLIC_ROUTES = [
  "/",
  "/products",
  "/products/xconnect-zero",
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

  if (profile === "xworkmate") {
    return [{ url: `${XWORKMATE_ORIGIN}/` }];
  }

  if (profile === "xconnect-zero") {
    return [{ url: `${XCONNECT_ZERO_ORIGIN}/` }];
  }

  if (profile === "open-platform") {
    return [{ url: `${OPEN_PLATFORM_ORIGIN}/` }];
  }

  if (profile === "svc-plus") {
    return [...new Set(SVC_PLUS_PUBLIC_ROUTES)].map((route) => ({
      url: `${SVC_PLUS_ORIGIN}${route}`,
    }));
  }

  const homeAlternates = {
    languages: {
      "zh-CN": `${BRAND_ORIGIN}/`,
      en: `${BRAND_ORIGIN}/en`,
      "x-default": `${BRAND_ORIGIN}/`,
    },
  };
  const paths = [
    "/",
    "/en",
    "/products/xconnect-zero",
    "/products/xconnect/referral",
    "/ebooks",
    ...publicDiscovery.resources.map(({ href }) => href),
    ...publicProductRoutes,
  ];
  // Content-service publishes the canonical blog sitemap on the console host.
  const entries: MetadataRoute.Sitemap = [...new Set(paths)]
    .filter((route) => route !== "/blogs")
    .map((route) => ({
      url: `${BRAND_ORIGIN}${route}`,
      ...(route === "/" || route === "/en"
        ? { alternates: homeAlternates }
        : {}),
    }));
  entries.push(...(await resolveCachedDocCatalogEntries()));
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}
