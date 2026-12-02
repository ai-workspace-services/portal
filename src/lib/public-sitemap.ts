import type { MetadataRoute } from "next";

import type { DocCollectionPayload } from "./docsServiceClient";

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
