import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/xconnect.json";
import XConnectProductView from "@/components/products/XConnectProductView";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import type { XConnectContent } from "@/lib/xconnectContent";
import referralContent from "@/data/content/referral.json";
import type { ReferralContent } from "@/lib/referral-content";
import {
  buildLanguageAlternates,
  resolveHostProfile,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const copy = content as XConnectContent;

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);
  const url = profile === "xconnect" ? origin : `${origin}/products/xconnect`;
  const imageUrl = `${origin}${copy.zh.sharing.image}`;

  return {
    title: copy.zh.sharing.title,
    description: copy.zh.sharing.description,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: copy.zh.sharing.title,
      description: copy.zh.sharing.description,
      images: [
        {
          url: imageUrl,
          alt: copy.zh.hero.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.zh.sharing.title,
      description: copy.zh.sharing.description,
      images: [imageUrl],
    },
  };
}

export default function XConnectPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "XConnect", path: "/products/xconnect" },
        ]}
      />
      <XConnectProductView content={copy} referralContent={referralContent as ReferralContent} />
    </>
  );
}
