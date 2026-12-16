import {
  buildBreadcrumbListJsonLd,
  serializeJsonLd,
  type SeoBreadcrumbItem,
} from "@/lib/seoBreadcrumbs";
import { BRAND_ORIGIN } from "@/lib/seoHostPolicy";

export function BreadcrumbJsonLd({
  items,
  origin = BRAND_ORIGIN,
}: {
  items: SeoBreadcrumbItem[];
  origin?: string;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(buildBreadcrumbListJsonLd(items, origin)),
      }}
    />
  );
}
