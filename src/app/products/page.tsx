import type { Metadata } from "next";
import { headers } from "next/headers";

import ProductOverview from "@/components/products/ProductOverview";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import { publicDiscovery } from "@/data/content/public-discovery";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products`;

  return {
    title: "Products",
    description: publicDiscovery.overview.description.en,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: "Products",
      description: publicDiscovery.overview.description.en,
    },
  };
}

export default async function ProductsPage() {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
        ]}
        origin={origin}
      />
      <ProductOverview />
    </>
  );
}
