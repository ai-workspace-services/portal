import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/referral.json";
import product from "@/data/content/xconnect.json";
import ReferralLanding from "@/components/referrals/ReferralLanding";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import type { ReferralContent } from "@/lib/referral-content";
import type { XConnectContent } from "@/lib/xconnectContent";
import {
  buildLanguageAlternates,
  resolveHostProfile,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const copy = content as ReferralContent;

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);
  const url =
    profile === "xconnect"
      ? `${origin}/referral`
      : `${origin}/products/xconnect/referral`;
  const imageUrl = `${origin}${copy.zh.seo.ogImage}`;

  return {
    title: copy.zh.seo.title,
    description: copy.zh.seo.description,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: copy.zh.seo.ogTitle,
      description: copy.zh.seo.ogDescription,
      images: [imageUrl],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.zh.seo.ogTitle,
      description: copy.zh.seo.ogDescription,
      images: [imageUrl],
    },
  };
}

export default async function XConnectReferralPage() {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);
  const breadcrumbItems =
    profile === "xconnect"
      ? [
          { name: "XConnect", path: "/" },
          { name: "Referral", path: "/referral" },
        ]
      : [
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "XConnect", path: "/products/xconnect" },
          { name: "Referral", path: "/products/xconnect/referral" },
        ];

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} origin={origin} />
      <ReferralLanding content={copy} product={product as XConnectContent} />
    </>
  );
}
