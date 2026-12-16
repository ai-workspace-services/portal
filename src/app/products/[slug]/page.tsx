// Marketing copy changes with a content push, not with a request. Prerender it
// and refresh in the background.
export const revalidate = 900;
export const dynamicParams = true;

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  getProduct,
  type WebsiteProductPayload,
} from "@/lib/docsServiceClient";
import ProductPageTemplate from "@/components/products/ProductPageTemplate";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

import xconnectData from "@/data/content/xconnect.json";
import xworkmateData from "@/data/content/xworkmate.json";
import openPlatformData from "@/data/content/open-platform.json";
import aiWorkspaceData from "@/data/content/ai-workspace.json";
import globalMeshData from "@/data/content/global-mesh.json";

const STATIC_FALLBACKS: Record<string, any> = {
  xconnect: xconnectData,
  xworkmate: xworkmateData,
  "open-platform": openPlatformData,
  "ai-workspace": aiWorkspaceData,
  "cloud-hub": globalMeshData,
};

export function generateStaticParams() {
  return Object.keys(STATIC_FALLBACKS).map((slug) => ({ slug }));
}

interface ProductSlugPageProps {
  params: Promise<{ slug: string }>;
}

import XWorkmateProductView from "@/components/products/XWorkmateProductView";

export async function generateMetadata({
  params,
}: ProductSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products/${slug}`;
  const raw = STATIC_FALLBACKS[slug];
  const localized = raw ? raw.zh || raw.en || raw : null;
  const title = localized?.hero?.title || slug;
  const description = localized?.hero?.subtitle;

  return {
    title,
    ...(description ? { description } : {}),
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title,
      ...(description ? { description } : {}),
    },
  };
}

export default async function ProductDynamicPage({
  params,
}: ProductSlugPageProps) {
  const { slug } = await params;

  if (slug === "xworkmate") {
    return (
      <>
        <BreadcrumbJsonLd
          items={[
            { name: "Home", path: "/" },
            { name: "Products", path: "/products" },
            { name: "XWorkmate", path: "/products/xworkmate" },
          ]}
        />
        <XWorkmateProductView />
      </>
    );
  }

  // 1. Try to fetch dynamic content from content-service (Git backed)
  let product: WebsiteProductPayload | null = await getProduct(slug);

  // 2. Fallback to static snapshot if content-service is offline or product not indexed yet
  if (!product && STATIC_FALLBACKS[slug]) {
    const raw = STATIC_FALLBACKS[slug];
    const localized = raw.zh || raw.en || raw;
    product = {
      slug,
      language: "zh",
      hero: localized.hero,
      wizard: localized.wizard,
      showcases: localized.showcases || [],
      solutions: localized.solutions || [],
    };
  }

  if (!product) {
    notFound();
  }

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: product.hero.title || slug, path: `/products/${slug}` },
        ]}
      />
      <ProductPageTemplate
        product={product}
        language={product.language || "zh"}
      />
    </>
  );
}
