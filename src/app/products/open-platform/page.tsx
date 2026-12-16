import type { Metadata } from "next";
import { headers } from "next/headers";
import OpenPlatformSolutionView from "@/components/products/OpenPlatformSolutionView";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import openPlatformData from "@/data/content/open-platform.json";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products/open-platform`;

  return {
    title: "Open Platform — 开源云中立基础设施平台",
    description: openPlatformData.zh.hero.subtitle,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: "Open Platform — 开源云中立基础设施平台",
      description: openPlatformData.zh.hero.subtitle,
    },
  };
}

export default function OpenPlatformPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "Open Platform", path: "/products/open-platform" },
        ]}
      />
      <OpenPlatformSolutionView />
    </>
  );
}
