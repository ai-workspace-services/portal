import type { MetadataRoute } from "next";

import {
  publicDiscovery,
  publicProductRoutes,
} from "@/data/content/public-discovery";
import {
  BRAND_ORIGIN,
  CONSOLE_CONTENT_ROUTES,
  CONSOLE_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_PUBLIC_ROUTES,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";
import type { BlogPostPayload, DocCollectionPayload } from "./docsServiceClient";

const MODULE_BOOT_TIMESTAMP = new Date();

export const SVC_PLUS_PUBLIC_ROUTES = [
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
] as const;

export function getBrandPublicPaths(): string[] {
  const paths = [
    "/",
    "/products/xconnect/referral",
    "/ebooks",
    ...publicDiscovery.resources.map(({ href }) => href),
    ...publicProductRoutes,
  ];
  // Content-service publishes the canonical blog sitemap on the console host.
  return [...new Set(paths)].filter((route) => route !== "/blogs");
}

export function getSvcPlusPublicPaths(): string[] {
  return [...new Set(SVC_PLUS_PUBLIC_ROUTES)];
}

export function getXConnectPublicPaths(): string[] {
  return [...new Set(XCONNECT_PUBLIC_ROUTES)];
}

export function getConsolePublicContentPaths(): string[] {
  return [...new Set(CONSOLE_CONTENT_ROUTES)];
}

export function resolveSitemapLastModified(
  env: Record<string, string | undefined> = process.env,
): Date {
  const candidates = [
    env.RELEASE_TIMESTAMP,
    env.VERCEL_GIT_COMMIT_DATE,
    env.NEXT_PUBLIC_RELEASE_TIMESTAMP,
    env.BUILD_TIMESTAMP,
  ];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const parsed = new Date(trimmed);
    if (Number.isFinite(parsed.getTime())) {
      return parsed;
    }
  }

  const tag = (
    env.NEXT_PUBLIC_RELEASE_TAG ||
    env.PORTAL_RELEASE_TAG ||
    env.RELEASE_TAG ||
    ""
  ).trim();
  const dateMatch = tag.match(/(\d{4})\.(\d{2})\.(\d{2})/);
  if (dateMatch) {
    const parsed = new Date(
      `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T00:00:00.000Z`,
    );
    if (Number.isFinite(parsed.getTime())) {
      return parsed;
    }
  }

  return MODULE_BOOT_TIMESTAMP;
}

export function publicSlugPath(slug: string): string {
  const parts = slug.split("/");
  if (parts.some((part) => !part || part === "." || part === ".."))
    throw new Error("Invalid public content slug");
  return parts.map(encodeURIComponent).join("/");
}

function validDate(raw?: string): Date | undefined {
  if (!raw) return undefined;
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

export function docCatalogEntries(
  origin: string,
  collections: DocCollectionPayload[],
): MetadataRoute.Sitemap {
  return collections.flatMap((collection) =>
    collection.versions.map((version) => ({
      url: `${origin}/docs/${publicSlugPath(collection.slug)}/${publicSlugPath(version.slug)}`,
      lastModified: validDate(version.updatedAt ?? collection.updatedAt),
    })),
  );
}

export function blogCatalogEntries(
  origin: string,
  posts: BlogPostPayload[],
): MetadataRoute.Sitemap {
  return posts
    .filter((post) => Boolean(post.slug))
    .map((post) => ({
      url: `${origin}/blogs/${publicSlugPath(post.slug)}`,
      lastModified: validDate(post.date),
    }));
}

export function buildHostStaticSitemapEntries(
  profile: SiteHostProfile,
  lastModified: Date = resolveSitemapLastModified(),
): MetadataRoute.Sitemap {
  switch (profile) {
    case "xconnect":
      return getXConnectPublicPaths().map((route) => ({
        url: `${XCONNECT_ORIGIN}${route}`,
        lastModified,
      }));
    case "svc-plus":
      return getSvcPlusPublicPaths().map((route) => ({
        url: `${SVC_PLUS_ORIGIN}${route}`,
        lastModified,
      }));
    case "brand":
      return getBrandPublicPaths().map((route) => ({
        url: `${BRAND_ORIGIN}${route}`,
        lastModified,
      }));
    case "console":
    case "internal":
      return [];
  }
}

export function getConsolePublicContentUrls(): string[] {
  return getConsolePublicContentPaths().map(
    (route) => `${CONSOLE_ORIGIN}${route}`,
  );
}
