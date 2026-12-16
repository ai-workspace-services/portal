import { BRAND_ORIGIN } from "@/lib/seoHostPolicy";

export type SeoBreadcrumbItem = {
  name: string;
  path: string;
};

export function resolveBreadcrumbItemUrl(origin: string, path: string): string {
  const normalizedOrigin = origin.replace(/\/$/, "");
  if (!path || path === "/") {
    return `${normalizedOrigin}/`;
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  return `${normalizedOrigin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildBreadcrumbListJsonLd(
  items: SeoBreadcrumbItem[],
  origin: string = BRAND_ORIGIN,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: resolveBreadcrumbItemUrl(origin, item.path),
    })),
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
