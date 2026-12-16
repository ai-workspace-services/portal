import type { MetadataRoute } from "next";

import type { DocCollectionPayload } from "./docsServiceClient";

const MODULE_BOOT_TIMESTAMP = new Date();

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
    if (Number.isFinite(parsed.getTime())) return parsed;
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
    if (Number.isFinite(parsed.getTime())) return parsed;
  }

  return MODULE_BOOT_TIMESTAMP;
}

export function staticSitemapEntries(
  origin: string,
  routes: readonly string[],
  lastModified: Date = resolveSitemapLastModified(),
): MetadataRoute.Sitemap {
  return [...new Set(routes)].map((route) => ({
    url: `${origin}${route}`,
    lastModified,
  }));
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
