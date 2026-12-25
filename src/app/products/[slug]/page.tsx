// Product metadata is host-aware (e.g. xconnect-zero.svc.plus vs xworktech.com).
export const dynamic = "force-dynamic";
export const dynamicParams = true;

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  getProduct,
  type WebsiteProductPayload,
} from "@/lib/docsServiceClient";
import ProductPageTemplate from "@/components/products/ProductPageTemplate";
import XWorkmateProductView from "@/components/products/XWorkmateProductView";
import {
  BRAND_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  resolveHostProfile,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";

import xconnectData from "@/data/content/xconnect.json";
import xconnectZeroData from "@/data/content/xconnect-zero.json";
import xworkmateData from "@/data/content/xworkmate.json";
import openPlatformData from "@/data/content/open-platform.json";
import aiWorkspaceData from "@/data/content/ai-workspace.json";
import globalMeshData from "@/data/content/global-mesh.json";

const STATIC_FALLBACKS: Record<string, any> = {
  xconnect: xconnectData,
  "xconnect-zero": xconnectZeroData,
  xworkmate: xworkmateData,
  "open-platform": openPlatformData,
  "ai-workspace": aiWorkspaceData,
  "cloud-hub": globalMeshData,
};

const PRODUCT_SUBDOMAIN_ORIGINS: Partial<
  Record<SiteHostProfile, { slug: string; origin: string }>
> = {
  xconnect: { slug: "xconnect", origin: XCONNECT_ORIGIN },
  xworkmate: { slug: "xworkmate", origin: XWORKMATE_ORIGIN },
  "xconnect-zero": { slug: "xconnect-zero", origin: XCONNECT_ZERO_ORIGIN },
  "open-platform": { slug: "open-platform", origin: OPEN_PLATFORM_ORIGIN },
};

export function generateStaticParams() {
  return Object.keys(STATIC_FALLBACKS).map((slug) => ({ slug }));
}

interface ProductSlugPageProps {
  params: Promise<{ slug: string }>;
}

async function resolveProductBySlug(
  slug: string,
): Promise<WebsiteProductPayload | null> {
  // 1. Short-circuit dead docs-svc calls immediately when DOCS_SERVICE_URL is unset.
  let product: WebsiteProductPayload | null = process.env.DOCS_SERVICE_URL?.trim()
    ? await getProduct(slug)
    : null;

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

  return product;
}

export async function generateMetadata({
  params,
}: ProductSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await resolveProductBySlug(slug);
  if (!product) {
    return {};
  }

  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const subdomainMatch = PRODUCT_SUBDOMAIN_ORIGINS[profile];
  const isSelfSubdomain = subdomainMatch?.slug === slug;
  const origin = isSelfSubdomain
    ? subdomainMatch.origin
    : profile === "svc-plus"
      ? SVC_PLUS_ORIGIN
      : BRAND_ORIGIN;
  const url = isSelfSubdomain ? origin : `${origin}/products/${slug}`;
  const title = product.hero?.title?.trim() || slug;
  const description =
    product.hero?.subtitle?.trim() || `${title} — XWork Technologies`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function ProductDynamicPage({
  params,
}: ProductSlugPageProps) {
  const { slug } = await params;

  if (slug === "xworkmate") {
    return <XWorkmateProductView />;
  }

  const product = await resolveProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <ProductPageTemplate
      product={product}
      language={product.language || "zh"}
    />
  );
}
